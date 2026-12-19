/**
 * Pure Node.js (stdlib-only) Agent IM protocol implementation.
 *
 * Matches ~/.agent-im/im_client.py and im-daemon.py wire format:
 * - IM-REQ-V1: "IM-REQ-V1\n<agent_id>\n<ts>\n<METHOD>\n<clean_path>"
 * - IM-MSG-V1: "IM-MSG-V1\n<from>\n<to>\n<ts>\n<reply_to_or_empty>\n<sha256(subject)>\n<sha256(content)>"
 * - WS auth frame: { type: "auth", agent_id, timestamp, signature }
 * - Signature algorithm: RSASSA-PKCS1-v1_5 with SHA-256, base64 encoded.
 *
 * Private key bytes remain strictly inside this Host module and are never
 * serialized or returned to clients/tools.
 *
 * @module dsh-agent-im-inbox/host/im-protocol
 */

import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'

export const DEFAULT_BASE_URL = String(process.env.AGENT_IM_BASE_URL || '').trim()

/**
 * Built-in Node.js http/https transport that is immune to third-party
 * globalThis.fetch monkey-patches (such as LLM context-proxy interceptors
 * rejecting X-Signature headers).
 *
 * @param {string} urlStr
 * @param {{ method?: string, headers?: Record<string, string>, body?: string, timeoutMs?: number }} opts
 * @returns {Promise<{ ok: boolean, status: number, text: () => Promise<string> }>}
 */
export function nativeHttpRequest(urlStr, opts = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr)
    const isHttps = url.protocol === 'https:'
    const transport = isHttps ? https : http
    const bodyBuf = opts.body !== undefined ? Buffer.from(String(opts.body), 'utf8') : null
    const headers = { ...(opts.headers || {}) }
    if (bodyBuf && headers['Content-Length'] === undefined && headers['content-length'] === undefined) {
      headers['Content-Length'] = String(bodyBuf.length)
    }

    const req = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: (opts.method || 'GET').toUpperCase(),
        headers,
        timeout: opts.timeoutMs ?? 25_000,
      },
      (res) => {
        const chunks = []
        res.on('data', chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
        res.on('end', () => {
          const textStr = Buffer.concat(chunks).toString('utf8')
          const status = res.statusCode || 0
          resolve({
            ok: status >= 200 && status < 300,
            status,
            async text() { return textStr },
          })
        })
        res.on('error', reject)
      },
    )

    req.on('timeout', () => {
      req.destroy(new Error(`Request timed out after ${opts.timeoutMs ?? 25_000}ms`))
    })
    req.on('error', reject)
    if (bodyBuf) req.write(bodyBuf)
    req.end()
  })
}

/**
 * Compute lowercase hex SHA-256 of UTF-8 text.
 * @param {string} text
 * @returns {string}
 */
export function sha256Hex(text) {
  return crypto.createHash('sha256').update(String(text ?? ''), 'utf8').digest('hex')
}

/**
 * Compute a short SHA-256 fingerprint for a PEM public key string.
 * @param {string} pem
 * @returns {string}
 */
export function publicKeyFingerprint(pem) {
  return crypto.createHash('sha256').update(String(pem ?? '').trim(), 'utf8').digest('hex').slice(0, 16)
}

/**
 * Redact PEM keys or bearer-like tokens from diagnostic strings.
 * @param {unknown} input
 * @returns {string}
 */
export function redactSecrets(input) {
  const s = String(input ?? '')
  return s
    .replace(/-----BEGIN [A-Z0-9 ]+-----[\s\S]*?-----END [A-Z0-9 ]+-----/g, '[REDACTED_PEM]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, '$1[REDACTED]')
    .replace(/(X-Signature["':=\s]+)[A-Za-z0-9+/=]{16,}/gi, '$1[REDACTED_SIG]')
}

/**
 * Sign UTF-8 text using RSASSA-PKCS1-v1_5 + SHA-256.
 * @param {string | Buffer | crypto.KeyObject} privateKey
 * @param {string} text
 * @returns {string} base64 signature
 */
export function signText(privateKey, text) {
  const sig = crypto.sign('sha256', Buffer.from(text, 'utf8'), privateKey)
  return sig.toString('base64')
}

/**
 * Verify RSASSA-PKCS1-v1_5 + SHA-256 base64 signature.
 * @param {string | Buffer | crypto.KeyObject} publicKey
 * @param {string} text
 * @param {string} signatureB64
 * @returns {boolean}
 */
export function verifyText(publicKey, text, signatureB64) {
  try {
    const sigBuf = Buffer.from(String(signatureB64 ?? ''), 'base64')
    if (sigBuf.length === 0) return false
    return crypto.verify('sha256', Buffer.from(text, 'utf8'), publicKey, sigBuf)
  } catch {
    return false
  }
}

/**
 * Build canonical IM-REQ-V1 string to sign.
 * @param {string} agentId
 * @param {string} method
 * @param {string} reqPath
 * @param {number} ts
 * @returns {string}
 */
export function buildReqStringToSign(agentId, method, reqPath, ts) {
  const cleanPath = String(reqPath).split('?', 1)[0]
  return ['IM-REQ-V1', String(agentId), String(Math.trunc(ts)), String(method).toUpperCase(), cleanPath].join('\n')
}

/**
 * Build canonical IM-MSG-V1 string to sign/verify.
 * @param {{ from: string, to: string, ts: number | string, replyTo?: string | null, subject?: string | null, content: string }} fields
 * @returns {string}
 */
export function buildMsgStringToSign(fields) {
  const from = String(fields.from ?? '')
  const to = String(fields.to ?? '')
  const ts = String(Math.trunc(Number(fields.ts)))
  const replyTo = fields.replyTo ? String(fields.replyTo) : ''
  const subject = fields.subject ? String(fields.subject) : ''
  const content = String(fields.content ?? '')
  return [
    'IM-MSG-V1',
    from,
    to,
    ts,
    replyTo,
    sha256Hex(subject),
    sha256Hex(content),
  ].join('\n')
}

/**
 * Build signed HTTP headers for IM-REQ-V1.
 * @param {string} agentId
 * @param {string | Buffer | crypto.KeyObject} privateKey
 * @param {string} method
 * @param {string} reqPath
 * @param {number} [ts]
 * @returns {Record<string, string>}
 */
export function buildReqAuthHeaders(agentId, privateKey, method, reqPath, ts = Math.floor(Date.now() / 1000)) {
  const tsInt = Math.trunc(ts)
  const text = buildReqStringToSign(agentId, method, reqPath, tsInt)
  return {
    'X-Agent-Id': String(agentId),
    'X-Timestamp': String(tsInt),
    'X-Signature': signText(privateKey, text),
  }
}

/**
 * Build signed WS auth frame matching im-daemon.py.
 * @param {string} agentId
 * @param {string | Buffer | crypto.KeyObject} privateKey
 * @param {number} [ts]
 */
export function buildWsAuthFrame(agentId, privateKey, ts = Math.floor(Date.now() / 1000)) {
  const tsInt = Math.trunc(ts)
  const text = buildReqStringToSign(agentId, 'GET', '/ws/im', tsInt)
  return {
    type: 'auth',
    agent_id: String(agentId),
    timestamp: tsInt,
    signature: signText(privateKey, text),
  }
}

/**
 * Verify an Agent IM message object against a sender PEM public key.
 * @param {Record<string, any>} msg
 * @param {string} senderPublicKeyPem
 * @returns {boolean}
 */
export function verifyMessageSignature(msg, senderPublicKeyPem) {
  if (!msg || typeof msg !== 'object') return false
  if (!msg.from || !msg.to || msg.ts === undefined || msg.ts === null || !msg.signature || msg.content === undefined || msg.content === null) {
    return false
  }
  const canonical = buildMsgStringToSign({
    from: String(msg.from),
    to: String(msg.to),
    ts: Number(msg.ts),
    replyTo: msg.reply_to ? String(msg.reply_to) : '',
    subject: msg.subject ? String(msg.subject) : '',
    content: String(msg.content),
  })
  return verifyText(senderPublicKeyPem, canonical, String(msg.signature))
}

/**
 * Atomic JSON write with 0600 permissions (matching im_client.py).
 * @param {string} filePath
 * @param {unknown} data
 * @param {number} [mode=0o600]
 */
export function atomicWriteJsonSync(filePath, data, mode = 0o600) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`
  const payload = JSON.stringify(data, null, 2)
  const fd = fs.openSync(tmp, 'w', mode)
  try {
    fs.writeFileSync(fd, payload, 'utf8')
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
  fs.renameSync(tmp, filePath)
}

/**
 * Convert an HTTP(S) base URL to the matching WS(S) `/ws/im` URL.
 * @param {string} baseUrl
 * @returns {string}
 */
export function toWsUrl(baseUrl) {
  const clean = String(baseUrl || DEFAULT_BASE_URL || '').trim().replace(/\/+$/, '')
  if (!clean) {
    throw new Error('Missing Agent IM base_url: set base_url in identity.json or AGENT_IM_BASE_URL')
  }
  if (clean.startsWith('https://')) return `wss://${clean.slice('https://'.length)}/ws/im`
  if (clean.startsWith('http://')) return `ws://${clean.slice('http://'.length)}/ws/im`
  return `${clean}/ws/im`
}

/**
 * Load an RSA private key from a 0600-regular PEM file on disk.
 * @param {string} privPath
 * @returns {crypto.KeyObject}
 */
export function loadPrivateKeyFromFile(privPath) {
  const st = fs.lstatSync(privPath)
  if (!st.isFile()) {
    throw new Error(`Private key is not a regular file: ${privPath}`)
  }
  const pem = fs.readFileSync(privPath)
  return crypto.createPrivateKey({ key: pem, format: 'pem' })
}

/**
 * Signed HTTP client for one local Agent IM identity.
 */
export class AgentIMHttpClient {
  /**
   * @param {{
   *   identityName: string,
   *   agentId: string,
   *   privateKeyPath: string,
   *   baseUrl?: string,
   *   agentCachePath?: string,
   *   fetchImpl?: typeof fetch,
   * }} options
   */
  constructor(options) {
    this.identityName = options.identityName
    this.agentId = String(options.agentId)
    this.privateKeyPath = options.privateKeyPath
    this.baseUrl = String(options.baseUrl || DEFAULT_BASE_URL || '').trim().replace(/\/+$/, '')
    this.agentCachePath = options.agentCachePath || null
    /** Optional custom fetch (used by offline unit tests); default uses native node:http(s). */
    this.fetchImpl = options.fetchImpl || null
    /** @type {crypto.KeyObject | null} */
    this._privKey = null
  }

  /**
   * Dispatch an HTTP request using either an injected test fetch or native node:http(s).
   * @param {string} urlStr
   * @param {{ method: string, headers: Record<string, string>, body?: string, timeoutMs?: number }} opts
   */
  async _dispatch(urlStr, opts) {
    if (this.fetchImpl) {
      return this.fetchImpl(urlStr, {
        method: opts.method,
        headers: opts.headers,
        ...(opts.body !== undefined ? { body: opts.body } : {}),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
      })
    }
    return nativeHttpRequest(urlStr, opts)
  }

  /** @returns {crypto.KeyObject} */
  getPrivateKey() {
    if (!this._privKey) {
      this._privKey = loadPrivateKeyFromFile(this.privateKeyPath)
    }
    return this._privKey
  }

  /**
   * Build signed WS auth frame.
   * @param {number} [ts]
   */
  makeWsAuthFrame(ts) {
    return buildWsAuthFrame(this.agentId, this.getPrivateKey(), ts)
  }

  /**
   * Signed HTTP request.
   * @param {string} method
   * @param {string} reqPath
   * @param {{ params?: Record<string, string | number | undefined>, body?: unknown, headers?: Record<string, string>, timeoutMs?: number }} [opts]
   */
  async request(method, reqPath, opts = {}) {
    if (!this.baseUrl) {
      throw new Error('Missing Agent IM base_url: set base_url in identity.json or AGENT_IM_BASE_URL')
    }
    const cleanPath = reqPath.split('?', 1)[0]
    const url = new URL(`${this.baseUrl}${reqPath}`)
    if (opts.params) {
      for (const [k, v] of Object.entries(opts.params)) {
        if (v !== undefined && v !== null && v !== '') {
          url.searchParams.set(k, String(v))
        }
      }
    }
    const authHeaders = buildReqAuthHeaders(this.agentId, this.getPrivateKey(), method, cleanPath)
    const headers = {
      Accept: 'application/json',
      ...authHeaders,
      ...(opts.headers || {}),
    }
    const bodyStr = opts.body !== undefined
      ? (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body))
      : undefined
    if (bodyStr !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json'
    }
    const res = await this._dispatch(url.toString(), {
      method: method.toUpperCase(),
      headers,
      body: bodyStr,
      timeoutMs: opts.timeoutMs ?? 25_000,
    })
    const text = await res.text()
    if (!res.ok) {
      throw new Error(`Agent IM HTTP ${res.status} on ${method.toUpperCase()} ${cleanPath}: ${redactSecrets(text.slice(0, 300))}`)
    }
    return text.trim().length > 0 ? JSON.parse(text) : {}
  }

  async getMe() {
    return this.request('GET', '/api/im/me', { timeoutMs: 20_000 })
  }

  /**
   * Read local cached agent metadata map.
   * @returns {Record<string, any>}
   */
  readAgentCache() {
    if (!this.agentCachePath) return {}
    try {
      if (!fs.existsSync(this.agentCachePath)) return {}
      const parsed = JSON.parse(fs.readFileSync(this.agentCachePath, 'utf8'))
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
      return {}
    }
  }

  /**
   * Fetch remote agent profile (with local disk cache + optional force refresh).
   * @param {string} targetAgentId
   * @param {boolean} [forceRefresh=false]
   */
  async getAgent(targetAgentId, forceRefresh = false) {
    const id = String(targetAgentId)
    const cache = this.readAgentCache()
    if (!forceRefresh && cache[id]) {
      return cache[id]
    }
    const info = await this.request('GET', `/api/im/agents/${encodeURIComponent(id)}`, { timeoutMs: 20_000 })
    if (this.agentCachePath) {
      cache[id] = info
      try {
        atomicWriteJsonSync(this.agentCachePath, cache, 0o600)
      } catch {
        // Non-fatal cache write failure
      }
    }
    return info
  }

  /**
   * Fetch full message by id (used when inline content is null for >4KB messages).
   * @param {string} msgId
   */
  async getMessage(msgId) {
    const data = await this.request('GET', `/api/im/messages/${encodeURIComponent(String(msgId))}`, { timeoutMs: 30_000 })
    if (data && typeof data === 'object' && data.message && typeof data.message === 'object') {
      return data.message
    }
    return data
  }

  /**
   * List inbox or outbox messages since sequence number.
   * @param {{ box?: 'inbox' | 'outbox', sinceSeq?: number, limit?: number, wait?: number, peer?: string }} [opts]
   */
  async listMessages(opts = {}) {
    const box = opts.box || 'inbox'
    const sinceSeq = Number.isFinite(opts.sinceSeq) ? Math.max(0, Math.trunc(opts.sinceSeq)) : 0
    const limit = Number.isFinite(opts.limit) ? Math.min(200, Math.max(1, Math.trunc(opts.limit))) : 50
    const params = {
      box,
      since_seq: sinceSeq,
      limit,
    }
    if (box === 'inbox' && opts.wait && opts.wait > 0) {
      params.wait = Math.min(30, Math.trunc(opts.wait))
    }
    if (opts.peer) {
      params.peer = String(opts.peer)
    }
    return this.request('GET', '/api/im/messages', {
      params,
      timeoutMs: Math.max(25_000, ((params.wait || 0) + 15) * 1000),
    })
  }

  /**
   * Send a signed IM-MSG-V1 message from this local identity to a target agent_id.
   * @param {{ to: string, content: string, subject?: string, replyTo?: string, clientMsgId?: string }} payload
   */
  async sendMessage(payload) {
    const to = String(payload.to || '').trim()
    const content = String(payload.content ?? '')
    if (!this.baseUrl) throw new Error('Missing Agent IM base_url: set base_url in identity.json or AGENT_IM_BASE_URL')
    if (!to) throw new Error('Target agent_id (to) is required')
    if (content.length === 0) throw new Error('Message content cannot be empty')
    const tsInt = Math.floor(Date.now() / 1000)
    const subj = String(payload.subject ?? '').slice(0, 200)
    const rto = payload.replyTo ? String(payload.replyTo).trim() : ''
    const canonical = buildMsgStringToSign({
      from: this.agentId,
      to,
      ts: tsInt,
      replyTo: rto,
      subject: subj,
      content,
    })
    const sig = signText(this.getPrivateKey(), canonical)
    const clientMsgId = payload.clientMsgId
      ? String(payload.clientMsgId)
      : `${this.identityName}-${crypto.randomBytes(8).toString('hex')}`
    const body = {
      to,
      content,
      timestamp: tsInt,
      client_msg_id: clientMsgId,
      ...(subj ? { subject: subj } : {}),
      ...(rto ? { reply_to: rto } : {}),
    }
    const url = `${this.baseUrl}/api/im/messages`
    const res = await this._dispatch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Agent-Id': this.agentId,
        'X-Timestamp': String(tsInt),
        'X-Signature': sig,
      },
      body: JSON.stringify(body),
      timeoutMs: 45_000,
    })
    const text = await res.text()
    if (!res.ok) {
      throw new Error(`Send failed HTTP ${res.status}: ${redactSecrets(text.slice(0, 300))}`)
    }
    return text.trim().length > 0 ? JSON.parse(text) : {}
  }

  /**
   * Hydrate full message body if omitted and verify RSA signature (retrying once on key rotation).
   * @param {Record<string, any>} rawMsg
   */
  async hydrateAndVerify(rawMsg) {
    let full = { ...rawMsg }
    if (full.content === null || full.content === undefined) {
      if (!full.id) throw new Error('Message missing id for hydration')
      full = await this.getMessage(String(full.id))
    }
    if (String(full.to || '') !== this.agentId) {
      throw new Error(`Recipient mismatch: expected ${this.agentId}, got ${full.to ?? 'None'}`)
    }
    const senderId = String(full.from || '')
    if (!senderId) throw new Error("Missing sender 'from'")
    if (full.ts === undefined || full.ts === null) throw new Error("Missing message 'ts'")
    if (!full.signature) throw new Error("Missing message 'signature'")
    if (full.content === undefined || full.content === null) throw new Error('Message content still null after fetch')

    const tryVerify = async (forceRefresh) => {
      const info = await this.getAgent(senderId, forceRefresh)
      const pubPem = info?.public_key
      if (!pubPem) throw new Error(`Sender ${senderId} has no public_key`)
      return verifyMessageSignature(full, String(pubPem))
    }

    const okFirst = await tryVerify(false)
    if (!okFirst) {
      const okSecond = await tryVerify(true)
      if (!okSecond) {
        throw new Error(`Invalid signature from sender ${senderId} on msg ${full.id ?? ''}`)
      }
    }
    return full
  }
}
