/**
 * Live WebSocket receiver (for `direct-ws` mailboxes) and local filesystem
 * spool watcher (for `watch-spool` mailboxes).
 *
 * Uses Node.js built-in globalThis.WebSocket and node:fs.watch — zero external
 * npm runtime dependencies.
 *
 * @module dsh-agent-im-inbox/host/ws-receiver
 */

import fs from 'node:fs'
import path from 'node:path'
import { redactSecrets, toWsUrl } from './im-protocol.js'

const HEARTBEAT_MS = 25_000
const WATCH_FALLBACK_POLL_MS = 5_000
const WATCH_DEBOUNCE_MS = 250

/**
 * Manages one `direct-ws` signed WebSocket connection with exponential backoff
 * and cursor-based replay.
 */
class DirectWsSession {
  /**
   * @param {import('./mailbox-store.js').MailboxStore} store
   * @param {string} mailbox
   */
  constructor(store, mailbox) {
    this.store = store
    this.mailbox = mailbox
    this.stopped = false
    this.backoffMs = 1_000
    /** @type {WebSocket | null} */
    this.ws = null
    /** @type {ReturnType<typeof setInterval> | null} */
    this.pingTimer = null
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.reconnectTimer = null
    /** @type {Promise<void>} */
    this.ingestChain = Promise.resolve()
  }

  start() {
    this.stopped = false
    this._connect()
  }

  stop() {
    this.stopped = true
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null }
    if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null }
    if (this.ws) {
      try { this.ws.close(1000, 'plugin-stopped') } catch { /* ignore */ }
      this.ws = null
    }
  }

  _scheduleReconnect(delayMs, reason) {
    if (this.stopped) return
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.store.setLiveRuntime(this.mailbox, {
      connected: false,
      detail: `reconnecting in ${Math.round(delayMs / 1000)}s`,
      lastError: reason || null,
    })
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this._connect()
    }, delayMs)
  }

  _connect() {
    if (this.stopped) return
    if (typeof globalThis.WebSocket !== 'function') {
      this.store.setLiveRuntime(this.mailbox, {
        connected: false,
        detail: 'WebSocket unavailable in Node runtime',
        lastError: 'globalThis.WebSocket is not available',
      })
      return
    }

    let client
    let ident
    let wsUrl
    try {
      ident = this.store.discoverIdentities().find(i => i.mailbox === this.mailbox)
      if (!ident) throw new Error(`Identity not found: ${this.mailbox}`)
      wsUrl = toWsUrl(ident.baseUrl)
      client = this.store.getHttpClient(this.mailbox)
    } catch (err) {
      const msg = redactSecrets(err?.message || String(err))
      this._scheduleReconnect(60_000, msg)
      return
    }

    const sinceSeq = ident.cursorSeq || 0
    this.store.setLiveRuntime(this.mailbox, {
      connected: false,
      detail: 'connecting',
      lastSeq: sinceSeq,
    })

    let ws
    try {
      ws = new globalThis.WebSocket(wsUrl)
    } catch (err) {
      const msg = redactSecrets(err?.message || String(err))
      const nextDelay = Math.min(this.backoffMs, 60_000)
      this.backoffMs = Math.min(this.backoffMs * 2, 60_000)
      this._scheduleReconnect(nextDelay, msg)
      return
    }
    this.ws = ws

    let authCoolDown = false
    let lastError = null

    const clearPing = () => {
      if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null }
    }

    ws.addEventListener('open', () => {
      if (this.stopped || this.ws !== ws) return
      try {
        const authFrame = client.makeWsAuthFrame()
        ws.send(JSON.stringify(authFrame))
        const latestIdent = this.store.discoverIdentities().find(i => i.mailbox === this.mailbox)
        const curSeq = latestIdent?.cursorSeq || 0
        ws.send(JSON.stringify({
          type: 'subscribe',
          req_id: `dsh-sub-${Date.now()}`,
          since_seq: curSeq,
        }))
        this.backoffMs = 1_000
        this.store.setLiveRuntime(this.mailbox, {
          connected: true,
          detail: 'subscribed',
          lastSeq: curSeq,
          lastError: null,
        })
        clearPing()
        this.pingTimer = setInterval(() => {
          if (this.ws === ws && ws.readyState === globalThis.WebSocket.OPEN) {
            try { ws.send(JSON.stringify({ type: 'ping' })) } catch { /* ignore */ }
          }
        }, HEARTBEAT_MS)
      } catch (err) {
        lastError = redactSecrets(err?.message || String(err))
        try { ws.close() } catch { /* ignore */ }
      }
    })

    ws.addEventListener('message', (event) => {
      if (this.stopped || this.ws !== ws) return
      let frame
      try {
        const text = typeof event.data === 'string' ? event.data : Buffer.from(event.data).toString('utf8')
        frame = JSON.parse(text)
      } catch {
        return
      }
      const ftype = frame?.type
      if (ftype === 'hello' || ftype === 'pong' || ftype === 'subscribed' || ftype === 'caught_up') {
        this.store.setLiveRuntime(this.mailbox, {
          connected: true,
          detail: ftype,
          lastError: null,
        })
      } else if (ftype === 'message') {
        const msgObj = frame.message && typeof frame.message === 'object' ? frame.message : frame
        this.ingestChain = this.ingestChain.then(async () => {
          if (this.stopped) return
          try {
            const res = await this.store.ingestDirectMessage(this.mailbox, msgObj)
            this.store.setLiveRuntime(this.mailbox, {
              connected: true,
              detail: `msg:${res.seq}`,
              lastSeq: res.seq,
              lastError: null,
            })
          } catch (err) {
            this.store.setLiveRuntime(this.mailbox, {
              connected: true,
              detail: 'ingest-error',
              lastError: redactSecrets(err?.message || String(err)),
            })
          }
        })
      } else if (ftype === 'error') {
        const code = String(frame.code || frame.error || frame.message || 'ws_error')
        lastError = redactSecrets(code)
        if (/401|unauth|signature/i.test(code)) {
          authCoolDown = true
          try { ws.close() } catch { /* ignore */ }
        }
      }
    })

    ws.addEventListener('error', (event) => {
      if (this.ws !== ws) return
      const msg = event?.message || event?.error?.message || 'WebSocket connection error'
      lastError = redactSecrets(msg)
    })

    ws.addEventListener('close', (event) => {
      clearPing()
      if (this.ws === ws) this.ws = null
      if (this.stopped) return
      const reason = lastError || (event?.reason ? redactSecrets(event.reason) : `closed (${event?.code ?? 0})`)
      if (authCoolDown || /401/.test(reason)) {
        this._scheduleReconnect(300_000, `auth_error: ${reason}`)
        return
      }
      const delay = Math.min(this.backoffMs, 60_000)
      this.backoffMs = Math.min(this.backoffMs * 2, 60_000)
      this._scheduleReconnect(delay, reason)
    })
  }
}

/**
 * Coordinates all `direct-ws` live sessions and `watch-spool` filesystem watchers.
 * Automatically reconciles whenever mailbox modes change.
 */
export class InboxCoordinator {
  /**
   * @param {import('./mailbox-store.js').MailboxStore} store
   */
  constructor(store) {
    this.store = store
    /** @type {Map<string, DirectWsSession>} */
    this.wsSessions = new Map()
    /** @type {Map<string, fs.FSWatcher[]>} */
    this.watchers = new Map()
    /** @type {Map<string, ReturnType<typeof setTimeout>>} */
    this.debounceTimers = new Map()
    /** @type {ReturnType<typeof setInterval> | null} */
    this.pollTimer = null
    /** @type {(() => void) | null} */
    this.unsubscribeStore = null
    this.stopped = false
  }

  start() {
    this.stopped = false
    this.reconcile()
    this.unsubscribeStore = this.store.subscribe((evt) => {
      if (evt.type === 'mailbox-mode-changed') {
        this.reconcile()
      }
    })
    // Low-overhead fallback poll so heartbeat/spool changes on watch-spool mailboxes
    // stay fresh even if a directory did not exist when the watcher started.
    this.pollTimer = setInterval(() => {
      if (this.stopped) return
      this._pollWatchMailboxes()
    }, WATCH_FALLBACK_POLL_MS)
  }

  stop() {
    this.stopped = true
    if (this.unsubscribeStore) { this.unsubscribeStore(); this.unsubscribeStore = null }
    if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null }
    for (const timer of this.debounceTimers.values()) clearTimeout(timer)
    this.debounceTimers.clear()
    for (const session of this.wsSessions.values()) session.stop()
    this.wsSessions.clear()
    for (const list of this.watchers.values()) {
      for (const w of list) { try { w.close() } catch { /* ignore */ } }
    }
    this.watchers.clear()
  }

  reconcile() {
    if (this.stopped) return
    const identities = this.store.discoverIdentities()
    const desiredWs = new Set()
    const desiredWatch = new Set()

    for (const ident of identities) {
      const mode = this.store.resolveMode(ident)
      if (mode === 'direct-ws') desiredWs.add(ident.mailbox)
      else if (mode === 'watch-spool') desiredWatch.add(ident.mailbox)
    }

    // Stop unneeded WS sessions
    for (const [mb, session] of this.wsSessions.entries()) {
      if (!desiredWs.has(mb)) {
        session.stop()
        this.wsSessions.delete(mb)
      }
    }
    // Start new WS sessions
    for (const mb of desiredWs) {
      if (!this.wsSessions.has(mb)) {
        const session = new DirectWsSession(this.store, mb)
        this.wsSessions.set(mb, session)
        session.start()
      }
    }

    // Stop unneeded watchers
    for (const [mb, list] of this.watchers.entries()) {
      if (!desiredWatch.has(mb)) {
        for (const w of list) { try { w.close() } catch { /* ignore */ } }
        this.watchers.delete(mb)
      }
    }
    // Start new watchers
    for (const ident of identities) {
      if (desiredWatch.has(ident.mailbox) && !this.watchers.has(ident.mailbox)) {
        this._watchMailbox(ident)
      }
    }
  }

  _watchMailbox(ident) {
    const dirs = [
      ident.stateDir,
      ident.outboxDir,
      path.join(ident.spoolDir, 'pending'),
      path.join(ident.spoolDir, 'processing'),
      path.join(ident.spoolDir, 'done'),
      path.join(ident.spoolDir, 'failed'),
      path.join(ident.spoolDir, 'rejected'),
    ]
    const list = []
    const triggerRefresh = () => {
      if (this.stopped) return
      const existing = this.debounceTimers.get(ident.mailbox)
      if (existing) clearTimeout(existing)
      this.debounceTimers.set(ident.mailbox, setTimeout(() => {
        this.debounceTimers.delete(ident.mailbox)
        if (!this.stopped) this.store.refresh('spool-changed', ident.mailbox)
      }, WATCH_DEBOUNCE_MS))
    }
    for (const dir of dirs) {
      if (!fs.existsSync(dir)) continue
      try {
        const watcher = fs.watch(dir, { persistent: false }, triggerRefresh)
        watcher.on('error', () => { /* fail-soft */ })
        list.push(watcher)
      } catch {
        // Ignore unwatched directory
      }
    }
    this.watchers.set(ident.mailbox, list)
  }

  _pollWatchMailboxes() {
    // Only emit a snapshot refresh when something actually changed on disk
    const before = this.store.snapshot()
    const beforeKey = JSON.stringify({
      m: before.mailboxes.map(m => [m.mailbox, m.connection.online, m.connection.lastSeq, m.counts.total, m.counts.pending, m.counts.done, m.counts.failed, m.counts.rejected, m.counts.outbound]),
    })
    const probe = this.store._buildSnapshot()
    const afterKey = JSON.stringify({
      m: probe.mailboxes.map(m => [m.mailbox, m.connection.online, m.connection.lastSeq, m.counts.total, m.counts.pending, m.counts.done, m.counts.failed, m.counts.rejected, m.counts.outbound]),
    })
    if (beforeKey !== afterKey) {
      this.store.refresh('poll-changed')
    }
  }
}
