import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

import {
  AgentIMHttpClient,
  atomicWriteJsonSync,
  buildMsgStringToSign,
  buildReqAuthHeaders,
  buildReqStringToSign,
  buildWsAuthFrame,
  nativeHttpRequest,
  redactSecrets,
  sha256Hex,
  signText,
  toWsUrl,
  verifyMessageSignature,
  verifyText,
} from '../src/host/im-protocol.js'
import { MailboxStore, envelopeKey } from '../src/host/mailbox-store.js'
import { sanitizeSnapshotForClient } from '../src/host/routes.js'
import { registerInboxTools } from '../src/host/tools.js'

function genRsaPair() {
  return crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
  })
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

test('im-protocol: IM-REQ-V1, WS auth frame, IM-MSG-V1 sign & verify', () => {
  const { publicKey, privateKey } = genRsaPair()
  const agentId = 'aaaa00000000000000000001'
  const targetId = 'bbbb00000000000000000002'
  const ts = 1797600000

  // Query string must be stripped before signing
  const reqStr = buildReqStringToSign(agentId, 'get', '/api/im/messages?box=inbox&since_seq=10', ts)
  assert.equal(reqStr, `IM-REQ-V1\n${agentId}\n${ts}\nGET\n/api/im/messages`)

  const headers = buildReqAuthHeaders(agentId, privateKey, 'GET', '/api/im/messages?box=inbox', ts)
  assert.equal(headers['X-Agent-Id'], agentId)
  assert.equal(headers['X-Timestamp'], String(ts))
  assert.equal(verifyText(publicKey, reqStr, headers['X-Signature']), true)

  // WS auth frame must use "timestamp" field and sign GET /ws/im
  const wsFrame = buildWsAuthFrame(agentId, privateKey, ts)
  assert.equal(wsFrame.type, 'auth')
  assert.equal(wsFrame.agent_id, agentId)
  assert.equal(wsFrame.timestamp, ts)
  const wsStr = `IM-REQ-V1\n${agentId}\n${ts}\nGET\n/ws/im`
  assert.equal(verifyText(publicKey, wsStr, wsFrame.signature), true)

  // IM-MSG-V1 with empty reply_to
  const msgContent = '{"action":"ping","hello":"世界"}'
  const subject = 'Hello Remote'
  const canonical = buildMsgStringToSign({
    from: agentId,
    to: targetId,
    ts,
    replyTo: '',
    subject,
    content: msgContent,
  })
  assert.equal(
    canonical,
    `IM-MSG-V1\n${agentId}\n${targetId}\n${ts}\n\n${sha256Hex(subject)}\n${sha256Hex(msgContent)}`,
  )
  const sig = signText(privateKey, canonical)
  const msg = {
    id: 'msg001',
    from: agentId,
    to: targetId,
    ts,
    reply_to: null,
    subject,
    content: msgContent,
    signature: sig,
  }
  assert.equal(verifyMessageSignature(msg, publicKey), true)
  // Tampering content breaks verification
  assert.equal(verifyMessageSignature({ ...msg, content: msgContent + ' ' }, publicKey), false)

  // Helpers
  assert.equal(toWsUrl('https://im.example.com/'), 'wss://im.example.com/ws/im')
  assert.equal(toWsUrl('http://127.0.0.1:8080'), 'ws://127.0.0.1:8080/ws/im')
  assert.throws(() => toWsUrl(''), /Missing Agent IM base_url/)
  assert.equal(
    redactSecrets('err -----BEGIN RSA PRIVATE KEY-----\nSECRET\n-----END RSA PRIVATE KEY----- done'),
    'err [REDACTED_PEM] done',
  )
})

test('im-protocol: nativeHttpRequest sends signed headers & JSON body over node:http', async () => {
  let received = null
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', c => chunks.push(c))
    req.on('end', () => {
      received = {
        method: req.method,
        url: req.url,
        sig: req.headers['x-signature'],
        body: Buffer.concat(chunks).toString('utf8'),
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: true, echo: received.body }))
    })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  try {
    const resp = await nativeHttpRequest(`http://127.0.0.1:${port}/api/im/messages?box=inbox`, {
      method: 'POST',
      headers: { 'X-Signature': 'signed-demo', 'Content-Type': 'application/json' },
      body: JSON.stringify({ hello: 'world' }),
    })
    assert.equal(resp.ok, true)
    assert.equal(resp.status, 200)
    const json = JSON.parse(await resp.text())
    assert.equal(json.ok, true)
    assert.equal(received.sig, 'signed-demo')
    assert.equal(received.url, '/api/im/messages?box=inbox')
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
})

test('im-protocol: hydrateAndVerify handles >4KB hydration and key rotation retry', async () => {
  const tmp = makeTempDir('aim-proto-')
  try {
    const localPair = genRsaPair()
    const senderOld = genRsaPair()
    const senderNew = genRsaPair()

    const privPath = path.join(tmp, 'private.pem')
    const cachePath = path.join(tmp, 'agents.json')
    fs.writeFileSync(privPath, localPair.privateKey, { mode: 0o600 })
    // Stale public key cached on disk
    atomicWriteJsonSync(cachePath, {
      sender123: { agent_id: 'sender123', name: 'remote-bot', public_key: senderOld.publicKey },
    })

    const ts = 1797600100
    const body = 'large payload '.repeat(500)
    const sig = signText(senderNew.privateKey, buildMsgStringToSign({
      from: 'sender123',
      to: 'local999',
      ts,
      replyTo: '',
      subject: 'Big Envelope',
      content: body,
    }))

    let agentFetchCount = 0
    const fakeFetch = async (url) => {
      if (String(url).includes('/api/im/messages/msgBig')) {
        return new Response(JSON.stringify({
          message: {
            id: 'msgBig',
            seq: 42,
            from: 'sender123',
            to: 'local999',
            ts,
            subject: 'Big Envelope',
            content: body,
            signature: sig,
          },
        }), { status: 200 })
      }
      if (String(url).includes('/api/im/agents/sender123')) {
        agentFetchCount += 1
        return new Response(JSON.stringify({
          agent_id: 'sender123',
          name: 'remote-bot',
          public_key: senderNew.publicKey,
        }), { status: 200 })
      }
      return new Response('not found', { status: 404 })
    }

    const client = new AgentIMHttpClient({
      identityName: 'inbox-agent',
      agentId: 'local999',
      privateKeyPath: privPath,
      baseUrl: 'https://im.test',
      agentCachePath: cachePath,
      fetchImpl: fakeFetch,
    })

    const verified = await client.hydrateAndVerify({
      id: 'msgBig',
      seq: 42,
      from: 'sender123',
      to: 'local999',
      content: null,
    })
    assert.equal(verified.content, body)
    assert.equal(agentFetchCount, 1)

    // Wrong recipient must reject
    await assert.rejects(
      () => client.hydrateAndVerify({ id: 'msgWrong', from: 'sender123', to: 'other', content: 'x', ts, signature: sig }),
      /Recipient mismatch/,
    )
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('MailboxStore: multi-mailbox discovery, remote->local attribution, watch-spool safety & direct-ws lifecycle', async () => {
  const tmp = makeTempDir('aim-store-')
  try {
    const imHome = path.join(tmp, 'agent-im')
    const pluginStateFile = path.join(tmp, 'plugin-state.json')
    const daemonPair = genRsaPair()
    const inboxPair = genRsaPair()
    const remotePair = genRsaPair()

    const daemonId = 'aaaa00000000000000000011'
    const inboxId = 'aaaa00000000000000000022'
    const keyMissingId = 'aaaa00000000000000000033'
    const remoteTrustedId = 'cccc00000000000000000101'
    const remoteExternalId = 'cccc00000000000000000202'

    // Setup identities (daemon-agent has live daemon, inbox-agent has no daemon, key-missing-agent lacks private.pem)
    for (const [name, id, desc, pair] of [
      ['daemon-agent', daemonId, 'Externally managed local worker', daemonPair],
      ['inbox-agent', inboxId, 'Local DSH inbox', inboxPair],
      ['incomplete-agent', keyMissingId, 'Identity without key', null],
    ]) {
      const idDir = path.join(imHome, 'identities', name)
      fs.mkdirSync(idDir, { recursive: true })
      if (pair) fs.writeFileSync(path.join(idDir, 'private.pem'), pair.privateKey, { mode: 0o600 })
      atomicWriteJsonSync(path.join(idDir, 'identity.json'), {
        agent_id: id,
        name,
        description: desc,
        fingerprint: 'fp-' + name,
        // Intentionally omit base_url on inbox-agent to verify sibling base_url inheritance
        ...(name === 'daemon-agent' ? { base_url: 'https://im.test' } : {}),
        created_at: 1797500000,
      })
    }

    // Setup daemon-agent watch-spool fixtures
    const daemonState = path.join(imHome, 'state', 'daemon-agent')
    atomicWriteJsonSync(path.join(daemonState, 'config.json'), {
      trusted_senders: { [remoteTrustedId]: 'remote-alpha', [inboxId]: 'inbox-agent', [daemonId]: 'self' },
    })
    atomicWriteJsonSync(path.join(daemonState, 'cache', 'agents.json'), {
      [remoteTrustedId]: { agent_id: remoteTrustedId, name: 'remote-alpha', description: 'Remote coordinator bot', public_key: remotePair.publicKey },
    })
    atomicWriteJsonSync(path.join(daemonState, 'daemon_heartbeat.json'), {
      pid: process.pid,
      connected: true,
      last_seq: 785,
      note: 'pong',
      ts: Date.now() / 1000,
    })

    // Done message from trusted remote-alpha
    atomicWriteJsonSync(path.join(daemonState, 'spool', 'done', '0000000785_msg785.json'), {
      received_at: 1797579640,
      verified: true,
      message: {
        id: 'msg785',
        seq: 785,
        from: remoteTrustedId,
        from_name: 'remote-alpha',
        to: daemonId,
        subject: 'dry_run draft request',
        content: '{"action":"dry_run"}',
        size: 20,
        ts: 1797579639,
        created_at: 1797579639.5,
      },
    })
    // Replay copy of same msg785 should be deduplicated
    atomicWriteJsonSync(path.join(daemonState, 'spool', 'done', '0000000785_msg785_replay.json'), {
      received_at: 1797579645,
      verified: true,
      message: {
        id: 'msg785',
        seq: 785,
        from: remoteTrustedId,
        from_name: 'remote-alpha',
        to: daemonId,
        subject: 'dry_run draft request',
        content: '{"action":"dry_run"}',
        size: 20,
        ts: 1797579639,
      },
    })
    // Self-echo probe in failed bucket
    atomicWriteJsonSync(path.join(daemonState, 'spool', 'failed', '0000000748_msg748.json'), {
      received_at: 1797570000,
      verified: true,
      message: {
        id: 'msg748',
        seq: 748,
        from: daemonId,
        from_name: 'daemon-agent',
        to: daemonId,
        subject: 'health-probe',
        content: 'probe',
        ts: 1797569999,
      },
    })
    // Rejected envelope in raw_meta format from untrusted external remote
    atomicWriteJsonSync(path.join(daemonState, 'spool', 'rejected', '0000000691_msg691.json'), {
      error: `Recipient mismatch: expected ${daemonId}, got None`,
      raw_meta: {
        id: 'msg691',
        seq: 691,
        from: remoteExternalId,
        from_name: 'ExternalBot',
        to: daemonId,
        subject: 'untrusted test',
        preview: 'preview text',
        ts: 1797502217,
      },
    })
    // Outbox reply linked to msg785
    atomicWriteJsonSync(path.join(daemonState, 'outbox', '1797579643_msg785_result.json'), {
      to: remoteTrustedId,
      reply_to: 'msg785',
      subject: 'Re: dry_run draft request',
      resp: { id: 'rep788', seq: 788, size: 120, status: 'sent', created_at: 1797579643.1 },
    })

    // Setup inbox-agent remote cache + fakeFetch for direct-ws ingest and reply
    const inboxState = path.join(imHome, 'state', 'inbox-agent')
    atomicWriteJsonSync(path.join(inboxState, 'cache', 'agents.json'), {
      [remoteTrustedId]: { agent_id: remoteTrustedId, name: 'remote-alpha', description: 'Remote coordinator bot', public_key: remotePair.publicKey },
    })

    const sentRequests = []
    const fakeFetch = async (url, init) => {
      if (String(url).endsWith('/api/im/messages') && init?.method === 'POST') {
        const parsed = JSON.parse(String(init.body))
        sentRequests.push(parsed)
        return new Response(JSON.stringify({ id: 'sent900', seq: 900, status: 'sent', created_at: 1797600500 }), { status: 201 })
      }
      return new Response(JSON.stringify({ messages: [] }), { status: 200 })
    }

    const store = new MailboxStore({ imHome, pluginStateFile, fetchImpl: fakeFetch })
    const snap = store.snapshot()

    // Check generic automatic defaults
    const daemonMb = snap.mailboxes.find(m => m.mailbox === 'daemon-agent')
    const inboxMb = snap.mailboxes.find(m => m.mailbox === 'inbox-agent')
    const incompleteMb = snap.mailboxes.find(m => m.mailbox === 'incomplete-agent')
    assert.equal(daemonMb.mode, 'watch-spool')
    assert.equal(daemonMb.connection.online, true)
    assert.match(daemonMb.connection.detail, /pong/)
    assert.equal(inboxMb.mode, 'direct-ws')
    assert.equal(incompleteMb.mode, 'disabled')

    // Check deduplication (msg785 appears once, not twice) and attribution
    const daemonEnvs = snap.envelopes.filter(e => e.mailbox === 'daemon-agent')
    assert.equal(daemonEnvs.length, 3)

    const env785 = daemonEnvs.find(e => e.id === 'msg785')
    assert.equal(env785.relation, 'remote-trusted')
    assert.equal(env785.sender.name, 'remote-alpha')
    assert.equal(env785.recipient.name, 'daemon-agent')
    assert.match(env785.routeLabel, /remote-alpha.*──▶.*daemon-agent/)
    assert.equal(env785.replyCount, 1)
    assert.equal(env785.replies[0].seq, 788)

    const env748 = daemonEnvs.find(e => e.id === 'msg748')
    assert.equal(env748.relation, 'self-echo')

    const env691 = daemonEnvs.find(e => e.id === 'msg691')
    assert.equal(env691.relation, 'remote-external')
    assert.equal(env691.queueStatus, 'rejected')
    assert.equal(env691.verified, false)
    assert.match(env691.error, /Recipient mismatch/)

    // watch-spool safety: cannot switch daemon-agent to direct-ws while daemon PID is alive
    assert.throws(() => store.setMailboxMode('daemon-agent', 'direct-ws'), /external daemon PID/)
    // watch-spool safety: cannot mutate queue status, but CAN mark read & note
    assert.throws(() => store.markEnvelope({ key: env785.key, status: 'pending' }), /read-only/)
    store.markEnvelope({ key: env785.key, read: false, note: 'checked by user' })
    assert.equal(store.snapshot().envelopes.find(e => e.key === env785.key).read, false)
    assert.equal(store.snapshot().envelopes.find(e => e.key === env785.key).note, 'checked by user')

    // Peer alias & explicit trust=false override: editing alias later MUST NOT clear trustOverride=false (P0-1 regression)
    store.updatePeerProfile(remoteTrustedId, { trusted: false })
    const afterUntrust = store.snapshot().envelopes.find(e => e.key === env785.key)
    assert.equal(afterUntrust.sender.trusted, false)
    assert.equal(afterUntrust.sender.trustOverride, false)
    assert.equal(afterUntrust.sender.trustSource, 'override')

    store.updatePeerProfile(remoteTrustedId, { alias: 'Remote-Alpha-Alias', note: 'Primary scheduler bot' })
    let renamed = store.snapshot().envelopes.find(e => e.key === env785.key)
    assert.equal(renamed.sender.name, 'Remote-Alpha-Alias')
    assert.equal(renamed.sender.trusted, false)
    assert.equal(renamed.sender.trustOverride, false)
    assert.match(renamed.routeLabel, /Remote-Alpha-Alias.*──▶.*daemon-agent/)

    // Reset trust override back to default (config.json trusted=true)
    store.updatePeerProfile(remoteTrustedId, { trusted: null })
    renamed = store.snapshot().envelopes.find(e => e.key === env785.key)
    assert.equal(renamed.sender.trusted, true)
    assert.equal(renamed.sender.trustOverride, null)
    assert.equal(renamed.sender.trustSource, 'config')

    // Verify 3-state verificationStatus & strict separation of remoteSenders (P1-1 & P1-6 regressions)
    assert.equal(renamed.verificationStatus, 'valid')
    assert.equal(env691.verificationStatus, 'invalid')
    const daemonAfter = store.snapshot().mailboxes.find(m => m.mailbox === 'daemon-agent')
    assert.equal(daemonAfter.remoteSenders.every(s => s.kind === 'remote'), true)
    assert.equal(daemonAfter.counts.selfEcho, 1)

    // Direct-ws ingest for inbox-agent (verified envelope -> spool/pending -> cursor advanced)
    const incomingTs = 1797600200
    const incomingContent = 'Please inspect latest report'
    const incomingSubj = 'From Remote Alpha to Local'
    const incomingSig = signText(remotePair.privateKey, buildMsgStringToSign({
      from: remoteTrustedId,
      to: inboxId,
      ts: incomingTs,
      replyTo: '',
      subject: incomingSubj,
      content: incomingContent,
    }))
    const ingestRes = await store.ingestDirectMessage('inbox-agent', {
      id: 'msgLocal1',
      seq: 11,
      from: remoteTrustedId,
      from_name: 'remote-alpha',
      to: inboxId,
      ts: incomingTs,
      subject: incomingSubj,
      content: incomingContent,
      signature: incomingSig,
    })
    assert.equal(ingestRes.status, 'pending')
    // Duplicate ingest is ignored
    const dupRes = await store.ingestDirectMessage('inbox-agent', {
      id: 'msgLocal1',
      seq: 11,
      from: remoteTrustedId,
      to: inboxId,
      ts: incomingTs,
      subject: incomingSubj,
      content: incomingContent,
      signature: incomingSig,
    })
    assert.equal(dupRes.status, 'duplicate')

    // Direct-ws queue transition actually moves spool file from pending -> done
    const localKey = envelopeKey('inbox-agent', 'msgLocal1')
    assert.equal(store.snapshot().envelopes.find(e => e.key === localKey).queueStatus, 'pending')
    store.markEnvelope({ key: localKey, status: 'done', read: true })
    const moved = store.snapshot().envelopes.find(e => e.key === localKey)
    assert.equal(moved.queueStatus, 'done')
    assert.equal(fs.existsSync(path.join(inboxState, 'spool', 'done', '0000000011_msgLocal1.json')), true)
    assert.equal(fs.existsSync(path.join(inboxState, 'spool', 'pending', '0000000011_msgLocal1.json')), false)

    // Direct-ws reply sends signed POST and records outbox file linked to msgLocal1
    const sendRes = await store.sendReply({
      mailbox: 'inbox-agent',
      to: remoteTrustedId,
      subject: 'Re: From Remote Alpha to Local',
      content: 'Received loud and clear!',
      replyTo: 'msgLocal1',
    })
    assert.equal(sendRes.ok, true)
    assert.equal(sentRequests.length, 1)
    assert.equal(sentRequests[0].reply_to, 'msgLocal1')
    const afterReply = store.snapshot().envelopes.find(e => e.key === localKey)
    assert.equal(afterReply.replyCount, 1)

    // Client snapshot sanitization strips host filesystem spoolFile
    const safeSnap = sanitizeSnapshotForClient(store.snapshot())
    for (const e of safeSnap.envelopes) {
      assert.equal('spoolFile' in e, false)
    }

    // Tool registration & render outputs clearly show Remote -> Local
    const registered = []
    const fakeCtx = {
      tools: {
        register(def) {
          registered.push(def)
          return () => {}
        },
      },
    }
    const disposeTools = registerInboxTools(fakeCtx, { store })
    assert.equal(registered.length, 6)
    const listTool = registered.find(t => t.name === 'agentim_list')
    const listVal = await listTool.execute({ mailbox: 'inbox-agent' }, {})
    const rendered = listTool.output.render({ mailbox: 'inbox-agent' }, listVal)
    assert.match(rendered[0].text, /Remote-Alpha-Alias.*──▶.*inbox-agent/)
    disposeTools()
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('client.js: DSH contract & UX review regression guards', () => {
  const clientPath = new URL('../src/client/client.js', import.meta.url)
  const src = fs.readFileSync(clientPath, 'utf8')

  // Must not import forbidden Harness client packages
  assert.equal(src.includes('@deepseek-ai/'), false)
  // Must use pure DSH theme tokens (no hardcoded rgba/hex colors)
  assert.equal(/rgba\s*\(/.test(src), false)
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(src), false)
  // P0-1: PeerEditModal initializes from trustOverride
  assert.match(src, /peer\.trustOverride === true/)
  assert.match(src, /peer\.trustOverride === false/)
  // P1-2: Dedicated outbound recipient filter
  assert.match(src, /outboundRecipientFilter/)
  // P1-3: Unread-only click guard
  assert.match(src, /if \(!unreadOnly && item\.direction === 'inbound' && !item\.read\)/)
  // P1-4: New compose leaves recipient empty instead of picking remoteAgents[0]
  assert.match(src, /useState\(initialTo \|\| ''\)/)
  // P1-7: Container query + narrow back navigation
  assert.match(src, /container-type:\s*inline-size/)
  assert.match(src, /aim-narrow-back/)
  // P1-9: Accessible modal semantics
  assert.match(src, /role:\s*'dialog'/)
  assert.match(src, /'aria-modal':\s*'true'/)
})
