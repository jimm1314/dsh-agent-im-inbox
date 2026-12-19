/**
 * HTTP JSON API + SSE live event stream for dsh-agent-im-inbox on DSH's shared webServer.
 *
 * Route prefix: /dsh-agent-im-inbox
 * SSE endpoint: /dsh-agent-im-inbox/events
 *
 * All responses use the standard envelope:
 *   { ok: true, value: ... }
 *   { ok: false, error: { code: string, message: string } }
 *
 * @module dsh-agent-im-inbox/host/routes
 */

import { redactSecrets } from './im-protocol.js'

export const ROUTE_PREFIX = '/dsh-agent-im-inbox'
export const SSE_PATH = `${ROUTE_PREFIX}/events`
const HEARTBEAT_MS = 20_000
const MAX_BODY_BYTES = 2 * 1024 * 1024

/**
 * Strip internal host filesystem paths before sending snapshot to browser clients.
 * @param {any} snap
 */
export function sanitizeSnapshotForClient(snap) {
  return {
    revision: snap.revision,
    generatedAt: snap.generatedAt,
    mailboxes: snap.mailboxes,
    envelopes: snap.envelopes.map(({ spoolFile, ...rest }) => rest),
    outbox: snap.outbox,
    remoteAgents: snap.remoteAgents,
    summary: snap.summary,
  }
}

/**
 * Send JSON response with safe headers.
 * @param {import('node:http').ServerResponse} res
 * @param {unknown} payload
 * @param {number} [status=200]
 */
function sendJson(res, payload, status = 200) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(body)
}

/**
 * Read JSON body with a hard size limit.
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<Record<string, any>>}
 */
async function readJsonBody(req) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buf.length
    if (total > MAX_BODY_BYTES) {
      throw new Error('Request body exceeds 2 MiB limit')
    }
    chunks.push(buf)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (text.length === 0) return {}
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Invalid JSON body')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON body must be an object')
  }
  return parsed
}

/**
 * Register HTTP and SSE routes on `ctx.webServer`.
 * @param {any} ctx
 * @param {{ store: import('./mailbox-store.js').MailboxStore }} options
 * @returns {() => void} disposer
 */
export function registerInboxRoutes(ctx, options) {
  const { store } = options
  /** @type {Set<import('node:http').ServerResponse>} */
  const subscribers = new Set()
  /** @type {ReturnType<typeof setInterval> | null} */
  let heartbeat = null

  const unsubscribeBroadcast = store.subscribe((evt) => {
    if (subscribers.size === 0) return
    const frame = `event: change\ndata: ${JSON.stringify(evt)}\n\n`
    for (const res of Array.from(subscribers)) {
      try {
        res.write(frame)
      } catch {
        subscribers.delete(res)
      }
    }
  })

  const handler = async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost')
      const pathname = url.pathname
      const method = (req.method || 'GET').toUpperCase()

      if (method === 'GET' && pathname === `${ROUTE_PREFIX}/state`) {
        sendJson(res, { ok: true, value: sanitizeSnapshotForClient(store.snapshot()) })
        return
      }

      if (method === 'POST' && pathname === `${ROUTE_PREFIX}/sync`) {
        const body = await readJsonBody(req)
        const mailbox = typeof body.mailbox === 'string' && body.mailbox.trim() ? body.mailbox.trim() : undefined
        const result = await store.sync(mailbox)
        sendJson(res, { ok: true, value: { ...result, state: sanitizeSnapshotForClient(store.snapshot()) } })
        return
      }

      if (method === 'POST' && pathname === `${ROUTE_PREFIX}/envelopes/mark`) {
        const body = await readJsonBody(req)
        const result = store.markEnvelope({
          key: body.key,
          read: body.read,
          status: body.status,
          note: body.note,
        })
        const { spoolFile, ...safeEnvelope } = result.envelope || {}
        sendJson(res, { ok: true, value: { envelope: safeEnvelope, revision: result.revision } })
        return
      }

      if (method === 'POST' && pathname === `${ROUTE_PREFIX}/envelopes/reply`) {
        const body = await readJsonBody(req)
        const result = await store.sendReply({
          mailbox: body.mailbox,
          to: body.to,
          subject: body.subject,
          content: body.content,
          replyTo: body.replyTo,
          allowWatchMode: false,
        })
        sendJson(res, { ok: true, value: result }, 201)
        return
      }

      if (method === 'POST' && pathname === `${ROUTE_PREFIX}/mailboxes/mode`) {
        const body = await readJsonBody(req)
        const result = store.setMailboxMode(String(body.mailbox || ''), String(body.mode || ''))
        sendJson(res, { ok: true, value: { ...result, state: sanitizeSnapshotForClient(store.snapshot()) } })
        return
      }

      if (method === 'POST' && pathname === `${ROUTE_PREFIX}/peers/profile`) {
        const body = await readJsonBody(req)
        const result = store.updatePeerProfile(String(body.agentId || ''), {
          alias: body.alias,
          note: body.note,
          trusted: body.trusted,
        })
        sendJson(res, { ok: true, value: { ...result, state: sanitizeSnapshotForClient(store.snapshot()) } })
        return
      }

      sendJson(res, { ok: false, error: { code: 'not_found', message: `Unknown route: ${method} ${pathname}` } }, 404)
    } catch (err) {
      const message = redactSecrets(err?.message || String(err))
      const isBadRequest = /required|invalid|not found|refusing|read-only|cannot|exceeds/i.test(message)
      sendJson(
        res,
        { ok: false, error: { code: isBadRequest ? 'invalid_input' : 'internal', message } },
        isBadRequest ? 400 : 500,
      )
    }
  }

  const sseHandler = (req, res) => {
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    })
    res.write('retry: 2000\n\n')
    res.write(`event: hello\ndata: ${JSON.stringify({ revision: store.snapshot().revision })}\n\n`)
    subscribers.add(res)
    res.on('error', () => { subscribers.delete(res) })

    if (!heartbeat) {
      heartbeat = setInterval(() => {
        for (const current of Array.from(subscribers)) {
          try {
            current.write(': ping\n\n')
          } catch {
            subscribers.delete(current)
          }
        }
      }, HEARTBEAT_MS)
    }

    req.on('close', () => {
      subscribers.delete(res)
      if (subscribers.size === 0 && heartbeat) {
        clearInterval(heartbeat)
        heartbeat = null
      }
    })
  }

  const disposers = [
    ctx.webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler }),
    ctx.webServer.register({ kind: 'exact', path: SSE_PATH, handler: sseHandler }),
  ]

  return () => {
    unsubscribeBroadcast()
    for (const dispose of disposers) {
      try { dispose() } catch { /* ignore */ }
    }
    if (heartbeat) { clearInterval(heartbeat); heartbeat = null }
    for (const res of Array.from(subscribers)) {
      try { res.end() } catch { /* ignore */ }
    }
    subscribers.clear()
  }
}
