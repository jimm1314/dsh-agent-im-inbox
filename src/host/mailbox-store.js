/**
 * Multi-mailbox local Agent IM store, spool scanner, remote-sender resolver,
 * and plugin state manager.
 *
 * Core guarantee:
 * - Every envelope is explicitly tagged with structured `sender` (remote/local/self)
 *   and `recipient` (local mailbox), plus `relation` ('remote-trusted' | 'remote-external'
 *   | 'local-peer' | 'self-echo') and `routeLabel`, so the UI and tools always make
 *   "which remote agent sent to which local agent" unmistakable.
 * - `watch-spool` mailboxes (externally managed daemons) are STRICTLY read-only on
 *   their spool directories to avoid interfering with an external daemon/worker.
 * - `direct-ws` mailboxes receive verified envelopes into their own spool/pending,
 *   maintain cursor/processed_ids, and allow queue transitions + manual replies
 *   without ever auto-executing incoming payloads.
 *
 * @module dsh-agent-im-inbox/host/mailbox-store
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  AgentIMHttpClient,
  DEFAULT_BASE_URL,
  atomicWriteJsonSync,
  publicKeyFingerprint,
  redactSecrets,
} from './im-protocol.js'

const SPOOL_BUCKETS = ['pending', 'processing', 'done', 'failed', 'rejected']
const USER_MUTABLE_STATUSES = new Set(['pending', 'processing', 'done', 'archived'])
const VALID_MODES = new Set(['watch-spool', 'direct-ws', 'disabled'])

/**
 * Short display tail of a 24-hex Agent IM ID (e.g. "3621").
 * @param {string} id
 * @returns {string}
 */
export function shortAgentId(id) {
  const s = String(id || '').trim()
  if (s.length <= 6) return s
  return s.slice(-4)
}

/**
 * Safely parse JSON file; returns fallback on missing/corrupt files.
 * @template T
 * @param {string} filePath
 * @param {T} fallback
 * @returns {T}
 */
function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback
    const raw = fs.readFileSync(filePath, 'utf8')
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

/**
 * Check if a PID is alive on the current host (best-effort).
 * @param {unknown} pid
 * @returns {boolean}
 */
function isPidAlive(pid) {
  const n = Number(pid)
  if (!Number.isInteger(n) || n <= 0) return false
  try {
    process.kill(n, 0)
    return true
  } catch (err) {
    return err?.code === 'EPERM'
  }
}

/**
 * Resolve default ~/.dsh directory (honoring DSH_HOME).
 * @param {...string} segments
 */
export function dshHomePath(...segments) {
  const override = process.env.DSH_HOME
  const base = override && override.length > 0 ? path.resolve(override) : path.join(os.homedir(), '.dsh')
  return path.join(base, ...segments)
}

/**
 * Normalize epoch timestamp (seconds or milliseconds) to milliseconds.
 * @param {unknown} value
 * @returns {number}
 */
function toEpochMs(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return 0
  return n < 1e12 ? Math.round(n * 1000) : Math.round(n)
}

/**
 * Build a concise plain-text preview for list rendering.
 * @param {string} content
 * @param {string} [fallbackPreview]
 * @returns {string}
 */
function makePreview(content, fallbackPreview) {
  const src = String(content || fallbackPreview || '').replace(/\s+/g, ' ').trim()
  if (src.length <= 240) return src
  return `${src.slice(0, 240)}…`
}

/**
 * Build canonical envelope composite key: "<mailbox>:<msgId>" (or filename fallback).
 * @param {string} mailbox
 * @param {string} msgId
 * @returns {string}
 */
export function envelopeKey(mailbox, msgId) {
  return `${mailbox}:${msgId}`
}

export class MailboxStore {
  /**
   * @param {{
   *   imHome?: string,
   *   pluginStateFile?: string,
   *   fetchImpl?: typeof fetch,
   *   now?: () => number,
   * }} [options]
   */
  constructor(options = {}) {
    this.imHome = path.resolve(options.imHome || path.join(os.homedir(), '.agent-im'))
    this.pluginStateFile = path.resolve(options.pluginStateFile || dshHomePath('dsh-agent-im-inbox.json'))
    this.fetchImpl = options.fetchImpl || null
    this.now = options.now || (() => Date.now())

    this.revision = 0
    /** @type {Set<(event: { type: string, revision: number, mailbox?: string, envelopeKey?: string }) => void>} */
    this.listeners = new Set()

    /** @type {Map<string, AgentIMHttpClient>} */
    this._clients = new Map()
    /** @type {Map<string, { connected: boolean, detail: string, updatedAt: number, lastSeq: number, lastError: string | null }>} */
    this._liveRuntime = new Map()

    this.pluginState = this._loadPluginState()
    this._snapshot = this._buildSnapshot()
  }

  /**
   * Subscribe to store change events (for SSE and watchers).
   * @param {(event: { type: string, revision: number, mailbox?: string, envelopeKey?: string }) => void} listener
   * @returns {() => void}
   */
  subscribe(listener) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  _emit(type, extra = {}) {
    this.revision += 1
    this._snapshot = this._buildSnapshot()
    const evt = { type, revision: this.revision, ...extra }
    for (const fn of this.listeners) {
      try { fn(evt) } catch { /* ignore subscriber errors */ }
    }
    return evt
  }

  _loadPluginState() {
    const raw = readJsonSafe(this.pluginStateFile, null)
    const state = raw && typeof raw === 'object' ? raw : {}
    return {
      version: 1,
      defaultBaseUrl: typeof state.defaultBaseUrl === 'string' ? state.defaultBaseUrl.trim() : '',
      mailboxModes: state.mailboxModes && typeof state.mailboxModes === 'object' ? { ...state.mailboxModes } : {},
      envelopeMeta: state.envelopeMeta && typeof state.envelopeMeta === 'object' ? { ...state.envelopeMeta } : {},
      peerProfiles: state.peerProfiles && typeof state.peerProfiles === 'object' ? { ...state.peerProfiles } : {},
    }
  }

  _savePluginState() {
    try {
      atomicWriteJsonSync(this.pluginStateFile, this.pluginState, 0o600)
    } catch (err) {
      console.warn('[dsh-agent-im-inbox] failed to persist plugin state:', redactSecrets(err?.message || err))
    }
  }

  /**
   * Current immutable snapshot for routes/tools.
   */
  snapshot() {
    return this._snapshot
  }

  /**
   * Rebuild snapshot from disk and emit a change event.
   * @param {string} [reason='refresh']
   * @param {string} [mailbox]
   */
  refresh(reason = 'refresh', mailbox) {
    return this._emit(reason, mailbox ? { mailbox } : {})
  }

  /**
   * Update live direct-WS runtime telemetry for a mailbox.
   * @param {string} mailbox
   * @param {{ connected: boolean, detail: string, lastSeq?: number, lastError?: string | null }} info
   */
  setLiveRuntime(mailbox, info) {
    const prev = this._liveRuntime.get(mailbox)
    const next = {
      connected: Boolean(info.connected),
      detail: String(info.detail || ''),
      updatedAt: this.now(),
      lastSeq: info.lastSeq !== undefined ? Number(info.lastSeq) : (prev?.lastSeq ?? 0),
      lastError: info.lastError !== undefined ? (info.lastError ? redactSecrets(info.lastError) : null) : (prev?.lastError ?? null),
    }
    this._liveRuntime.set(mailbox, next)
    const changed = !prev || prev.connected !== next.connected || prev.detail !== next.detail || prev.lastSeq !== next.lastSeq || prev.lastError !== next.lastError
    if (changed) {
      this._emit('runtime-changed', { mailbox })
    }
  }

  /**
   * Discover all registered local identities under `<imHome>/identities/*`.
   */
  discoverIdentities() {
    const identitiesDir = path.join(this.imHome, 'identities')
    if (!fs.existsSync(identitiesDir)) return []
    let entries = []
    try {
      entries = fs.readdirSync(identitiesDir, { withFileTypes: true })
    } catch {
      return []
    }
    const result = []
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const name = entry.name
      const dir = path.join(identitiesDir, name)
      const identFile = path.join(dir, 'identity.json')
      const ident = readJsonSafe(identFile, null)
      if (!ident || !ident.agent_id) continue
      const privPath = path.join(dir, 'private.pem')
      const stateDir = path.join(this.imHome, 'state', name)
      const heartbeat = readJsonSafe(path.join(stateDir, 'daemon_heartbeat.json'), null)
      const config = readJsonSafe(path.join(stateDir, 'config.json'), null)
      const cursor = readJsonSafe(path.join(stateDir, 'cursor.json'), null)
      const hasExternalDaemon = Boolean(heartbeat && isPidAlive(heartbeat.pid))

      result.push({
        mailbox: name,
        agentId: String(ident.agent_id),
        shortId: shortAgentId(String(ident.agent_id)),
        name: String(ident.name || name),
        description: String(ident.description || ''),
        fingerprint: String(ident.fingerprint || ''),
        baseUrl: String(ident.base_url || '').trim(),
        createdAt: toEpochMs(ident.created_at),
        hasPrivateKey: fs.existsSync(privPath),
        privateKeyPath: privPath,
        stateDir,
        spoolDir: path.join(stateDir, 'spool'),
        outboxDir: path.join(stateDir, 'outbox'),
        cachePath: path.join(stateDir, 'cache', 'agents.json'),
        config,
        heartbeat,
        cursorSeq: Number(cursor?.last_seq || 0),
        hasExternalDaemon,
      })
    }
    // Inherit baseUrl for older identities missing base_url:
    // priority: identity.json base_url > pluginState.defaultBaseUrl > env AGENT_IM_BASE_URL > sibling identity base_url
    const siblingBaseUrl = result.find(r => r.baseUrl)?.baseUrl || ''
    const fallbackBaseUrl = this.pluginState?.defaultBaseUrl || DEFAULT_BASE_URL || siblingBaseUrl
    if (fallbackBaseUrl) {
      for (const item of result) {
        if (!item.baseUrl) item.baseUrl = fallbackBaseUrl
      }
    }
    result.sort((a, b) => a.mailbox.localeCompare(b.mailbox))
    return result
  }

  /**
   * Decide effective mode for a discovered local identity.
   * Generic, collision-safe defaults:
   * - Explicit user override in plugin state always wins.
   * - Running external daemon (or existing daemon_heartbeat.json) -> `watch-spool`
   *   so this plugin never competes with an external daemon's WebSocket cursor.
   * - Otherwise, if private key & baseUrl are present -> `direct-ws` (ready out of the box);
   *   identities missing a private key or baseUrl default to `disabled`.
   */
  resolveMode(ident) {
    const override = this.pluginState.mailboxModes[ident.mailbox]
    if (override && VALID_MODES.has(override)) {
      return override
    }
    if (ident.hasExternalDaemon || ident.heartbeat !== null) return 'watch-spool'
    if (ident.hasPrivateKey && ident.baseUrl) return 'direct-ws'
    return 'disabled'
  }

  /**
   * Get or create an AgentIMHttpClient for a local mailbox.
   * @param {string} mailbox
   * @returns {AgentIMHttpClient}
   */
  getHttpClient(mailbox) {
    const ident = this.discoverIdentities().find(item => item.mailbox === mailbox)
    if (!ident) throw new Error(`Unknown local mailbox: ${mailbox}`)
    if (!ident.hasPrivateKey) throw new Error(`Private key missing for local mailbox: ${mailbox}`)
    const existing = this._clients.get(mailbox)
    if (existing && existing.agentId === ident.agentId && existing.baseUrl === ident.baseUrl) {
      return existing
    }
    const client = new AgentIMHttpClient({
      identityName: ident.mailbox,
      agentId: ident.agentId,
      privateKeyPath: ident.privateKeyPath,
      baseUrl: ident.baseUrl,
      agentCachePath: ident.cachePath,
      fetchImpl: this.fetchImpl,
    })
    this._clients.set(mailbox, client)
    return client
  }

  /**
   * Persist an incoming verified (or rejected) message for a `direct-ws` mailbox.
   * Writes spool file BEFORE advancing cursor to guarantee crash safety.
   *
   * @param {string} mailbox
   * @param {Record<string, any>} rawMsg
   * @returns {Promise<{ seq: number, status: 'pending' | 'duplicate' | 'rejected', envelopeKey?: string }>}
   */
  async ingestDirectMessage(mailbox, rawMsg) {
    const ident = this.discoverIdentities().find(item => item.mailbox === mailbox)
    if (!ident) throw new Error(`Unknown local mailbox: ${mailbox}`)
    const mode = this.resolveMode(ident)
    if (mode !== 'direct-ws') {
      throw new Error(`Mailbox ${mailbox} is in ${mode} mode, refusing direct ingest`)
    }

    const seq = Number(rawMsg?.seq || 0)
    const msgId = String(rawMsg?.id || '')
    const cursorPath = path.join(ident.stateDir, 'cursor.json')
    const processedPath = path.join(ident.stateDir, 'processed_ids.json')
    const processedData = readJsonSafe(processedPath, { ids: [] })
    const processedIds = Array.isArray(processedData?.ids) ? processedData.ids.map(String) : []
    const processedSet = new Set(processedIds)

    const advanceCursor = (nextSeq) => {
      const prev = Number(readJsonSafe(cursorPath, { last_seq: 0 })?.last_seq || 0)
      if (nextSeq > prev) {
        atomicWriteJsonSync(cursorPath, { last_seq: nextSeq, updated_at: Math.floor(this.now() / 1000) }, 0o600)
      }
    }

    if (msgId && processedSet.has(msgId)) {
      advanceCursor(seq)
      return { seq, status: 'duplicate', envelopeKey: envelopeKey(mailbox, msgId) }
    }

    const client = this.getHttpClient(mailbox)
    try {
      const verified = await client.hydrateAndVerify(rawMsg)
      const vId = String(verified.id || msgId || `msg_${Date.now()}`)
      const vSeq = Number(verified.seq || seq || 0)
      const fileName = `${String(vSeq).padStart(10, '0')}_${vId}.json`
      const pendingPath = path.join(ident.spoolDir, 'pending', fileName)
      const record = {
        received_at: this.now() / 1000,
        verified: true,
        source: 'dsh-direct-ws',
        message: verified,
      }
      atomicWriteJsonSync(pendingPath, record, 0o600)

      processedIds.push(vId)
      const trimmed = processedIds.slice(-2000)
      atomicWriteJsonSync(processedPath, { ids: trimmed }, 0o600)
      advanceCursor(vSeq)

      const key = envelopeKey(mailbox, vId)
      this._emit('envelope-received', { mailbox, envelopeKey: key })
      return { seq: vSeq, status: 'pending', envelopeKey: key }
    } catch (err) {
      const errMsg = redactSecrets(err?.message || String(err))
      const rId = msgId || `unknown_${Date.now()}`
      const fileName = `${String(seq).padStart(10, '0')}_${rId}.json`
      const rejectedPath = path.join(ident.spoolDir, 'rejected', fileName)
      atomicWriteJsonSync(rejectedPath, {
        error: errMsg,
        rejected_at: this.now() / 1000,
        raw_meta: { ...rawMsg, content: undefined },
      }, 0o600)
      advanceCursor(seq)
      const key = envelopeKey(mailbox, rId)
      this._emit('envelope-rejected', { mailbox, envelopeKey: key })
      return { seq, status: 'rejected', envelopeKey: key }
    }
  }

  /**
   * Perform an HTTP catch-up sync for one mailbox (or all active mailboxes).
   * - `watch-spool`: rescans local disk spool/outbox/heartbeat (zero network write/cursor mutation).
   * - `direct-ws`: pulls missed inbox messages since cursor + recent outbox + refreshes unknown remote profiles.
   *
   * @param {string} [mailbox]
   */
  async sync(mailbox) {
    const identities = this.discoverIdentities()
    const targets = mailbox
      ? identities.filter(item => item.mailbox === mailbox)
      : identities.filter(item => this.resolveMode(item) !== 'disabled')

    const results = []
    for (const ident of targets) {
      const mode = this.resolveMode(ident)
      if (mode === 'direct-ws') {
        try {
          const client = this.getHttpClient(ident.mailbox)
          const cursor = Number(readJsonSafe(path.join(ident.stateDir, 'cursor.json'), { last_seq: 0 })?.last_seq || 0)
          const data = await client.listMessages({ box: 'inbox', sinceSeq: cursor, limit: 100, wait: 0 })
          const msgs = Array.isArray(data?.messages) ? data.messages : (Array.isArray(data?.items) ? data.items : [])
          let received = 0
          let rejected = 0
          let duplicates = 0
          for (const msg of msgs) {
            const r = await this.ingestDirectMessage(ident.mailbox, msg)
            if (r.status === 'pending') received += 1
            else if (r.status === 'rejected') rejected += 1
            else duplicates += 1
          }
          // Also fetch recent outbox items for display continuity
          try {
            const outData = await client.listMessages({ box: 'outbox', sinceSeq: 0, limit: 50, wait: 0 })
            const outMsgs = Array.isArray(outData?.messages) ? outData.messages : (Array.isArray(outData?.items) ? outData.items : [])
            for (const om of outMsgs) {
              if (!om?.id) continue
              const outFile = path.join(ident.outboxDir, `${Math.trunc(Number(om.ts || om.created_at || Date.now() / 1000))}_${om.id}_synced.json`)
              if (!fs.existsSync(outFile)) {
                atomicWriteJsonSync(outFile, {
                  to: om.to,
                  to_name: om.to_name || '',
                  reply_to: om.reply_to || '',
                  subject: om.subject || '',
                  content: om.content || om.preview || '',
                  resp: {
                    id: om.id,
                    seq: om.seq,
                    size: om.size,
                    status: 'sent',
                    created_at: om.created_at || om.ts,
                  },
                }, 0o600)
              }
            }
          } catch {
            // Optional outbox backfill failure is non-fatal
          }
          const latestCursor = Number(readJsonSafe(path.join(ident.stateDir, 'cursor.json'), { last_seq: 0 })?.last_seq || 0)
          const live = this._liveRuntime.get(ident.mailbox)
          this.setLiveRuntime(ident.mailbox, {
            connected: live?.connected ?? false,
            detail: live?.connected ? live.detail : 'http-synced',
            lastSeq: latestCursor,
            lastError: null,
          })
          results.push({ mailbox: ident.mailbox, mode, ok: true, pulled: msgs.length, received, rejected, duplicates, cursorSeq: latestCursor })
        } catch (err) {
          const msg = redactSecrets(err?.message || String(err))
          const live = this._liveRuntime.get(ident.mailbox)
          this.setLiveRuntime(ident.mailbox, {
            connected: live?.connected ?? false,
            detail: live?.detail || 'sync-error',
            lastError: msg,
          })
          results.push({ mailbox: ident.mailbox, mode, ok: false, error: msg })
        }
      } else {
        results.push({ mailbox: ident.mailbox, mode, ok: true, rescanned: true })
      }
    }
    this._emit('synced', mailbox ? { mailbox } : {})
    return { results, revision: this.revision }
  }

  /**
   * Update mode for a local mailbox ('direct-ws' | 'watch-spool' | 'disabled').
   * @param {string} mailbox
   * @param {string} mode
   */
  setMailboxMode(mailbox, mode) {
    if (!VALID_MODES.has(mode)) {
      throw new Error(`Invalid mode "${mode}". Allowed: direct-ws, watch-spool, disabled`)
    }
    const ident = this.discoverIdentities().find(item => item.mailbox === mailbox)
    if (!ident) {
      throw new Error(`Unknown local mailbox: ${mailbox}`)
    }
    if (mode === 'direct-ws' && ident.hasExternalDaemon) {
      throw new Error(`Refusing direct-ws for ${mailbox}: external daemon PID ${ident.heartbeat?.pid} is currently running. Stop the external daemon first or keep watch-spool mode.`)
    }
    this.pluginState.mailboxModes[mailbox] = mode
    this._savePluginState()
    this._emit('mailbox-mode-changed', { mailbox })
    return { mailbox, mode, revision: this.revision }
  }

  /**
   * Update custom alias/note/trust tag for a remote agent ID so the UI displays friendly names.
   * @param {string} agentId
   * @param {{ alias?: string, note?: string, trusted?: boolean | null }} patch
   */
  updatePeerProfile(agentId, patch) {
    const id = String(agentId || '').trim()
    if (!id) throw new Error('agentId is required')
    const current = this.pluginState.peerProfiles[id] || {}
    const next = { ...current }
    if (patch.alias !== undefined) {
      const cleaned = String(patch.alias).trim().slice(0, 60)
      if (cleaned) next.alias = cleaned
      else delete next.alias
    }
    if (patch.note !== undefined) {
      const cleaned = String(patch.note).trim().slice(0, 240)
      if (cleaned) next.note = cleaned
      else delete next.note
    }
    if (patch.trusted !== undefined) {
      if (patch.trusted === null) delete next.trusted
      else next.trusted = Boolean(patch.trusted)
    }
    if (Object.keys(next).length === 0) delete this.pluginState.peerProfiles[id]
    else this.pluginState.peerProfiles[id] = next
    this._savePluginState()
    this._emit('peer-updated')
    return { agentId: id, profile: next, revision: this.revision }
  }

  /**
   * Mark an envelope read/unread, attach a human note, or (for direct-ws mailboxes only)
   * move queue status among pending / processing / done / archived.
   *
   * @param {{ key: string, read?: boolean, status?: string, note?: string }} input
   */
  markEnvelope(input) {
    const key = String(input?.key || '').trim()
    if (!key) throw new Error('Envelope key is required')
    const existing = this._snapshot.envelopes.find(e => e.key === key)
    if (!existing) throw new Error(`Envelope not found: ${key}`)

    const meta = { ...(this.pluginState.envelopeMeta[key] || {}) }
    if (input.read !== undefined) {
      meta.readAt = input.read ? this.now() : null
    }
    if (input.note !== undefined) {
      const trimmed = String(input.note).trim().slice(0, 1000)
      if (trimmed) meta.note = trimmed
      else delete meta.note
    }
    if (input.status !== undefined) {
      const targetStatus = String(input.status)
      if (!USER_MUTABLE_STATUSES.has(targetStatus)) {
        throw new Error(`Invalid status "${targetStatus}". Allowed: pending, processing, done, archived`)
      }
      if (existing.mailboxMode !== 'direct-ws') {
        throw new Error(`Mailbox "${existing.mailbox}" is in read-only ${existing.mailboxMode} mode; queue status cannot be mutated here`)
      }
      if (existing.queueStatus === 'rejected') {
        throw new Error('Rejected envelopes cannot be moved into active queue statuses')
      }
      // Actually move the spool file for direct-ws when transitioning between pending/processing/done
      if (existing.spoolFile && (targetStatus === 'pending' || targetStatus === 'processing' || targetStatus === 'done')) {
        const ident = this.discoverIdentities().find(i => i.mailbox === existing.mailbox)
        if (ident && fs.existsSync(existing.spoolFile)) {
          const targetDir = path.join(ident.spoolDir, targetStatus)
          fs.mkdirSync(targetDir, { recursive: true })
          const destPath = path.join(targetDir, path.basename(existing.spoolFile))
          if (destPath !== existing.spoolFile) {
            fs.renameSync(existing.spoolFile, destPath)
          }
        }
        delete meta.archived
      } else if (targetStatus === 'archived') {
        meta.archived = true
      }
      meta.statusUpdatedAt = this.now()
    }

    this.pluginState.envelopeMeta[key] = meta
    this._savePluginState()
    this._emit('envelope-marked', { mailbox: existing.mailbox, envelopeKey: key })
    const updated = this._snapshot.envelopes.find(e => e.key === key)
    return { envelope: updated, revision: this.revision }
  }

  /**
   * Send a signed reply or new envelope from a `direct-ws` local mailbox to a remote agent.
   * Records the sent receipt into `<stateDir>/outbox/` and updates the snapshot.
   *
   * @param {{ mailbox: string, to: string, subject?: string, content: string, replyTo?: string, allowWatchMode?: boolean }} input
   */
  async sendReply(input) {
    const mailbox = String(input?.mailbox || '').trim()
    const to = String(input?.to || '').trim()
    const content = String(input?.content ?? '').trim()
    const subject = String(input?.subject ?? '').trim().slice(0, 200)
    const replyTo = input?.replyTo ? String(input.replyTo).trim() : ''

    if (!mailbox) throw new Error('mailbox is required')
    if (!to) throw new Error('Target agent_id (to) is required')
    if (!content) throw new Error('Message content cannot be empty')

    const ident = this.discoverIdentities().find(i => i.mailbox === mailbox)
    if (!ident) throw new Error(`Unknown local mailbox: ${mailbox}`)
    const mode = this.resolveMode(ident)
    if (mode !== 'direct-ws' && !input?.allowWatchMode) {
      throw new Error(`Mailbox "${mailbox}" is in read-only "${mode}" mode. Use a direct-ws mailbox (e.g. local-agent) to send replies.`)
    }

    const client = this.getHttpClient(mailbox)
    const resp = await client.sendMessage({ to, content, subject, replyTo })
    const tsSec = Math.floor(this.now() / 1000)
    const outId = String(resp?.id || replyTo || `sent_${tsSec}`)
    const outFile = path.join(ident.outboxDir, `${tsSec}_${outId}_dsh_reply.json`)
    atomicWriteJsonSync(outFile, {
      to,
      reply_to: replyTo || null,
      subject,
      content,
      sent_by: 'dsh-agent-im-inbox',
      resp,
    }, 0o600)

    this._emit('envelope-sent', { mailbox })
    return {
      ok: true,
      mailbox,
      to,
      replyTo: replyTo || null,
      subject,
      response: resp,
      revision: this.revision,
    }
  }

  /**
   * Assemble the complete normalized state snapshot across all local mailboxes.
   */
  _buildSnapshot() {
    const identities = this.discoverIdentities()
    /** @type {Map<string, any>} */
    const localById = new Map()
    for (const ident of identities) {
      localById.set(ident.agentId, ident)
    }

    // Aggregate remote agent profile cache + trusted_senders across all local states
    /** @type {Map<string, { agentId: string, name: string, description: string, fingerprint: string, cachedFrom: string[] }>} */
    const knownAgents = new Map()
    /** @type {Map<string, Set<string>>} */
    const trustedByMailbox = new Map()
    /** @type {Map<string, string>} */
    const trustedLabels = new Map()

    for (const ident of identities) {
      knownAgents.set(ident.agentId, {
        agentId: ident.agentId,
        name: ident.name,
        description: ident.description,
        fingerprint: ident.fingerprint,
        cachedFrom: [ident.mailbox],
      })
      const trustedSet = new Set()
      const cfgTrusted = ident.config?.trusted_senders
      if (cfgTrusted && typeof cfgTrusted === 'object') {
        for (const [tid, label] of Object.entries(cfgTrusted)) {
          trustedSet.add(String(tid))
          if (label && !trustedLabels.has(String(tid))) {
            trustedLabels.set(String(tid), String(label))
          }
        }
      }
      trustedByMailbox.set(ident.mailbox, trustedSet)

      const cache = readJsonSafe(ident.cachePath, {})
      if (cache && typeof cache === 'object') {
        for (const [aid, info] of Object.entries(cache)) {
          if (!info || typeof info !== 'object') continue
          const prev = knownAgents.get(aid)
          const fp = info.fingerprint || (info.public_key ? publicKeyFingerprint(info.public_key) : '')
          knownAgents.set(aid, {
            agentId: aid,
            name: String(info.name || prev?.name || ''),
            description: String(info.description || prev?.description || ''),
            fingerprint: String(fp || prev?.fingerprint || ''),
            cachedFrom: Array.from(new Set([...(prev?.cachedFrom || []), ident.mailbox])),
          })
        }
      }
    }

    /**
     * Resolve rich display identity for any sender/recipient agentId.
     * @param {string} agentId
     * @param {string} fallbackName
     * @param {string} targetMailbox
     * @param {string} targetAgentId
     */
    const resolveActor = (agentId, fallbackName, targetMailbox, targetAgentId) => {
      const id = String(agentId || '')
      const localMatch = localById.get(id)
      const cached = knownAgents.get(id)
      const peerOverride = this.pluginState.peerProfiles[id]
      const mailboxTrusted = trustedByMailbox.get(targetMailbox)?.has(id) ?? false
      const trustOverride = peerOverride?.trusted !== undefined ? Boolean(peerOverride.trusted) : null
      const trustSource = trustOverride !== null ? 'override' : (mailboxTrusted ? 'config' : 'default')
      const trusted = trustOverride !== null ? trustOverride : mailboxTrusted
      const officialName = String(cached?.name || fallbackName || trustedLabels.get(id) || '').trim()
      const displayName = String(peerOverride?.alias || officialName || `Agent-${shortAgentId(id)}`)
      let kind = 'remote'
      if (id && id === targetAgentId) kind = 'self'
      else if (localMatch) kind = 'local'

      return {
        agentId: id,
        shortId: shortAgentId(id),
        name: displayName,
        officialName: officialName || displayName,
        alias: peerOverride?.alias || null,
        note: peerOverride?.note || null,
        description: String(cached?.description || ''),
        fingerprint: String(cached?.fingerprint || ''),
        localMailbox: localMatch ? localMatch.mailbox : null,
        kind,
        trusted,
        trustOverride,
        trustSource,
      }
    }

    /** @type {any[]} */
    const allEnvelopes = []
    /** @type {any[]} */
    const allOutbox = []
    /** @type {any[]} */
    const mailboxes = []

    for (const ident of identities) {
      const mode = this.resolveMode(ident)

      // 1. Scan outbox records first so we can link replies onto inbound envelopes
      /** @type {Map<string, any[]>} */
      const repliesByReplyTo = new Map()
      const seenOutboxKeys = new Set()
      if (fs.existsSync(ident.outboxDir)) {
        let outFiles = []
        try {
          outFiles = fs.readdirSync(ident.outboxDir).filter(f => f.endsWith('.json')).sort()
        } catch {
          outFiles = []
        }
        for (const fname of outFiles) {
          const fullPath = path.join(ident.outboxDir, fname)
          const raw = readJsonSafe(fullPath, null)
          if (!raw || typeof raw !== 'object') continue
          const resp = raw.resp && typeof raw.resp === 'object' ? raw.resp : {}
          const outId = String(resp.id || fname.replace(/\.json$/, ''))
          const dedupeKey = `${ident.mailbox}:${outId}`
          if (seenOutboxKeys.has(dedupeKey)) continue
          seenOutboxKeys.add(dedupeKey)

          const toId = String(raw.to || '')
          const recipientActor = resolveActor(toId, String(raw.to_name || ''), ident.mailbox, ident.agentId)
          const sentAt = toEpochMs(resp.created_at || Number(fname.split('_')[0]) || 0)
          const outRecord = {
            key: `out:${ident.mailbox}:${outId}`,
            id: outId,
            mailbox: ident.mailbox,
            mailboxMode: mode,
            direction: 'outbound',
            seq: Number(resp.seq || 0),
            replyTo: raw.reply_to ? String(raw.reply_to) : null,
            subject: String(raw.subject || '(无主题)'),
            content: raw.content ? String(raw.content) : '',
            size: Number(resp.size || 0),
            status: String(resp.status || 'sent'),
            sentAt,
            sender: {
              agentId: ident.agentId,
              shortId: ident.shortId,
              name: ident.name,
              officialName: ident.name,
              localMailbox: ident.mailbox,
              kind: 'local',
              trusted: true,
            },
            recipient: recipientActor,
            routeLabel: `本地 ${ident.name} ──▶ ${recipientActor.kind === 'remote' ? '远端' : recipientActor.kind === 'self' ? '本机自发' : '本地'} ${recipientActor.name}`,
          }
          allOutbox.push(outRecord)
          if (outRecord.replyTo) {
            const list = repliesByReplyTo.get(outRecord.replyTo) || []
            list.push(outRecord)
            repliesByReplyTo.set(outRecord.replyTo, list)
          }
        }
      }

      // 2. Scan spool buckets
      /** @type {Map<string, any>} */
      const byMsgId = new Map()
      const bucketPriority = { pending: 5, processing: 4, done: 3, failed: 2, rejected: 1 }

      for (const bucket of SPOOL_BUCKETS) {
        const bDir = path.join(ident.spoolDir, bucket)
        if (!fs.existsSync(bDir)) continue
        let files = []
        try {
          files = fs.readdirSync(bDir).filter(f => f.endsWith('.json')).sort()
        } catch {
          files = []
        }
        for (const fname of files) {
          const fullPath = path.join(bDir, fname)
          const raw = readJsonSafe(fullPath, null)
          if (!raw || typeof raw !== 'object') continue

          const isReplay = fname.includes('_replay')
          const isRejectedShape = bucket === 'rejected' && !raw.message && raw.raw_meta
          const msg = isRejectedShape ? raw.raw_meta : (raw.message && typeof raw.message === 'object' ? raw.message : raw)
          const msgId = String(msg.id || fname.replace(/\.json$/, ''))
          const seq = Number(msg.seq || 0)
          const fromId = String(msg.from || '')
          const fromNameRaw = String(msg.from_name || '')
          const toId = String(msg.to || ident.agentId)
          const sender = resolveActor(fromId, fromNameRaw, ident.mailbox, ident.agentId)
          const recipient = {
            agentId: toId,
            shortId: shortAgentId(toId),
            name: ident.name,
            officialName: ident.name,
            description: ident.description,
            localMailbox: ident.mailbox,
            kind: 'local',
          }

          let relation = 'remote-external'
          if (sender.kind === 'self') relation = 'self-echo'
          else if (sender.kind === 'local') relation = 'local-peer'
          else if (sender.trusted) relation = 'remote-trusted'

          const key = envelopeKey(ident.mailbox, msgId)
          const uiMeta = this.pluginState.envelopeMeta[key] || {}
          const effectiveQueueStatus = uiMeta.archived ? 'archived' : bucket
          const receivedAt = toEpochMs(raw.received_at || raw.rejected_at || msg.created_at || msg.ts || 0)
          const sentAt = toEpochMs(msg.created_at || msg.ts || raw.received_at || 0)
          const content = msg.content !== undefined && msg.content !== null ? String(msg.content) : ''
          const preview = makePreview(content, msg.preview)
          const linkedReplies = (repliesByReplyTo.get(msgId) || []).sort((a, b) => a.sentAt - b.sentAt)

          // Default read status: historical completed/failed items in watch-spool default read
          // until explicitly toggled; pending/processing/rejected start unread so new mail stands out.
          const defaultRead = bucket === 'done' || bucket === 'failed'
          const isRead = uiMeta.readAt !== undefined ? Boolean(uiMeta.readAt) : defaultRead

          const senderRoleTag = relation === 'self-echo'
            ? '自发回声'
            : relation === 'local-peer'
              ? '本机本地'
              : relation === 'remote-trusted'
                ? '远端·信任'
                : '远端·外部'

          const verificationStatus = (isRejectedShape || bucket === 'rejected' || raw.verified === false)
            ? 'invalid'
            : (raw.verified === true ? 'valid' : 'unverified')

          const envelope = {
            key,
            id: msgId,
            seq,
            mailbox: ident.mailbox,
            mailboxName: ident.name,
            mailboxMode: mode,
            direction: 'inbound',
            queueStatus: effectiveQueueStatus,
            rawBucket: bucket,
            isReplay,
            verified: verificationStatus === 'valid',
            verificationStatus,
            error: raw.error ? redactSecrets(String(raw.error)) : null,
            subject: String(msg.subject || '(无主题)'),
            preview,
            content,
            size: Number(msg.size || Buffer.byteLength(content || preview, 'utf8')),
            replyTo: msg.reply_to ? String(msg.reply_to) : null,
            clientMsgId: msg.client_msg_id ? String(msg.client_msg_id) : null,
            sentAt,
            receivedAt,
            read: isRead,
            readAt: uiMeta.readAt || null,
            note: uiMeta.note || '',
            relation,
            senderRoleTag,
            sender,
            recipient,
            routeLabel: `${senderRoleTag} ${sender.name} ──▶ 本地 ${recipient.name}`,
            replies: linkedReplies,
            replyCount: linkedReplies.length,
            spoolFile: fullPath,
            fileName: fname,
          }

          // Deduplicate replay copies of the same message ID within one mailbox
          const prev = byMsgId.get(msgId)
          if (!prev) {
            byMsgId.set(msgId, envelope)
          } else {
            const prevScore = (prev.isReplay ? 0 : 10) + (bucketPriority[prev.rawBucket] || 0)
            const nextScore = (envelope.isReplay ? 0 : 10) + (bucketPriority[envelope.rawBucket] || 0)
            if (nextScore > prevScore) {
              byMsgId.set(msgId, envelope)
            }
          }
        }
      }

      const mailboxEnvelopes = Array.from(byMsgId.values())
      allEnvelopes.push(...mailboxEnvelopes)

      // Compute per-mailbox counts & separated remote-sender vs local-peer/self-echo breakdowns
      const counts = { total: mailboxEnvelopes.length, pending: 0, processing: 0, done: 0, failed: 0, rejected: 0, archived: 0, unread: 0, outbound: 0, localPeer: 0, selfEcho: 0 }
      /** @type {Map<string, { agentId: string, shortId: string, name: string, relation: string, kind: string, trusted: boolean, count: number, unread: number, lastAt: number }>} */
      const senderSummaryMap = new Map()
      /** @type {Map<string, { agentId: string, shortId: string, name: string, relation: string, kind: string, trusted: boolean, count: number, unread: number, lastAt: number }>} */
      const remoteSenderMap = new Map()

      for (const env of mailboxEnvelopes) {
        if (env.queueStatus in counts) counts[env.queueStatus] += 1
        if (!env.read) counts.unread += 1
        if (env.relation === 'local-peer') counts.localPeer += 1
        if (env.relation === 'self-echo') counts.selfEcho += 1
        const sid = env.sender.agentId || env.sender.name
        const bump = (map) => {
          const cur = map.get(sid) || {
            agentId: env.sender.agentId,
            shortId: env.sender.shortId,
            name: env.sender.name,
            relation: env.relation,
            kind: env.sender.kind,
            trusted: env.sender.trusted,
            count: 0,
            unread: 0,
            lastAt: 0,
          }
          cur.count += 1
          if (!env.read) cur.unread += 1
          if ((env.sentAt || env.receivedAt) > cur.lastAt) cur.lastAt = env.sentAt || env.receivedAt
          map.set(sid, cur)
        }
        bump(senderSummaryMap)
        if (env.sender.kind === 'remote') bump(remoteSenderMap)
      }
      counts.outbound = allOutbox.filter(o => o.mailbox === ident.mailbox).length

      const remoteSenders = Array.from(remoteSenderMap.values()).sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)
      const topSenders = Array.from(senderSummaryMap.values()).sort((a, b) => {
        const aRemote = a.kind === 'remote' ? 1 : 0
        const bRemote = b.kind === 'remote' ? 1 : 0
        return (bRemote - aRemote) || (b.count - a.count) || (b.lastAt - a.lastAt)
      })

      // Compute connection health
      let connection = { online: false, status: 'disabled', detail: '已停用', lastHeartbeatAt: 0, lastSeq: ident.cursorSeq, lastError: null, pid: null }
      if (mode === 'watch-spool') {
        const hb = ident.heartbeat
        const hbTs = toEpochMs(hb?.ts || 0)
        const alive = Boolean(hb && isPidAlive(hb.pid))
        const fresh = hbTs > 0 && (this.now() - hbTs) < 120_000
        const online = alive && Boolean(hb?.connected) && fresh
        const hbDetail = hb?.note || hb?.detail || hb?.last_event || (hb?.connected ? 'connected' : '')
        connection = {
          online,
          status: online ? 'daemon-online' : (alive ? 'daemon-reconnecting' : 'daemon-offline'),
          detail: hbDetail ? `${hbDetail}${hb?.pid ? ` · PID ${hb.pid}` : ''}` : '未检测到外部守护进程心跳',
          lastHeartbeatAt: hbTs,
          lastSeq: Math.max(ident.cursorSeq, Number(hb?.last_seq || 0)),
          lastError: null,
          pid: hb?.pid ?? null,
        }
      } else if (mode === 'direct-ws') {
        const live = this._liveRuntime.get(ident.mailbox)
        connection = {
          online: Boolean(live?.connected),
          status: live?.connected ? 'ws-online' : (live?.lastError ? 'ws-error' : 'ws-connecting'),
          detail: live?.detail || '等待连接',
          lastHeartbeatAt: live?.updatedAt || 0,
          lastSeq: Math.max(ident.cursorSeq, Number(live?.lastSeq || 0)),
          lastError: live?.lastError || null,
          pid: process.pid,
        }
      }

      mailboxes.push({
        mailbox: ident.mailbox,
        agentId: ident.agentId,
        shortId: ident.shortId,
        name: ident.name,
        description: ident.description,
        fingerprint: ident.fingerprint,
        baseUrl: ident.baseUrl,
        mode,
        hasExternalDaemon: ident.hasExternalDaemon,
        canSend: mode === 'direct-ws' && ident.hasPrivateKey,
        canMutateQueue: mode === 'direct-ws',
        connection,
        counts,
        remoteSenders,
        topSenders,
      })
    }

    // Sort newest first by real message send time (sentAt), then seq, then receivedAt
    allEnvelopes.sort((a, b) => ((b.sentAt || b.receivedAt) - (a.sentAt || a.receivedAt)) || (b.seq - a.seq) || (b.receivedAt - a.receivedAt))
    allOutbox.sort((a, b) => (b.sentAt - a.sentAt) || (b.seq - a.seq))

    // Aggregate remote agents roster across all mailboxes
    /** @type {Map<string, any>} */
    const remoteRosterMap = new Map()
    for (const [aid, info] of knownAgents.entries()) {
      if (localById.has(aid)) continue
      const peerOverride = this.pluginState.peerProfiles[aid]
      remoteRosterMap.set(aid, {
        agentId: aid,
        shortId: shortAgentId(aid),
        name: peerOverride?.alias || info.name || trustedLabels.get(aid) || `Agent-${shortAgentId(aid)}`,
        officialName: info.name || trustedLabels.get(aid) || aid,
        alias: peerOverride?.alias || null,
        note: peerOverride?.note || null,
        description: info.description || '',
        fingerprint: info.fingerprint || '',
        trusted: peerOverride?.trusted !== undefined
          ? Boolean(peerOverride.trusted)
          : Array.from(trustedByMailbox.values()).some(s => s.has(aid)),
        sentCount: 0,
        targetMailboxes: [],
      })
    }
    for (const env of allEnvelopes) {
      if (env.sender.kind !== 'remote' || !env.sender.agentId) continue
      const existing = remoteRosterMap.get(env.sender.agentId) || {
        agentId: env.sender.agentId,
        shortId: env.sender.shortId,
        name: env.sender.name,
        officialName: env.sender.officialName,
        alias: env.sender.alias,
        note: env.sender.note,
        description: env.sender.description,
        fingerprint: env.sender.fingerprint,
        trusted: env.sender.trusted,
        sentCount: 0,
        targetMailboxes: [],
      }
      existing.sentCount += 1
      if (!existing.targetMailboxes.includes(env.mailbox)) {
        existing.targetMailboxes.push(env.mailbox)
      }
      remoteRosterMap.set(env.sender.agentId, existing)
    }

    const remoteAgents = Array.from(remoteRosterMap.values()).sort((a, b) => b.sentCount - a.sentCount || a.name.localeCompare(b.name))

    // Active mailboxes summary
    const enabledMailboxes = mailboxes.filter(m => m.mode !== 'disabled')
    const enabledNames = new Set(enabledMailboxes.map(m => m.mailbox))
    const visibleEnvelopes = allEnvelopes.filter(e => enabledNames.has(e.mailbox))
    const visibleOutbox = allOutbox.filter(o => enabledNames.has(o.mailbox))

    const summary = {
      enabledMailboxes: enabledMailboxes.length,
      totalMailboxes: mailboxes.length,
      onlineMailboxes: enabledMailboxes.filter(m => m.connection.online).length,
      pending: visibleEnvelopes.filter(e => e.queueStatus === 'pending').length,
      processing: visibleEnvelopes.filter(e => e.queueStatus === 'processing').length,
      done: visibleEnvelopes.filter(e => e.queueStatus === 'done').length,
      failed: visibleEnvelopes.filter(e => e.queueStatus === 'failed').length,
      rejected: visibleEnvelopes.filter(e => e.queueStatus === 'rejected').length,
      archived: visibleEnvelopes.filter(e => e.queueStatus === 'archived').length,
      unread: visibleEnvelopes.filter(e => !e.read).length,
      total: visibleEnvelopes.length,
      outbound: visibleOutbox.length,
      remoteSenders: remoteAgents.length,
    }

    return {
      revision: this.revision,
      generatedAt: this.now(),
      imHome: this.imHome,
      mailboxes,
      envelopes: visibleEnvelopes,
      outbox: visibleOutbox,
      remoteAgents,
      summary,
    }
  }
}
