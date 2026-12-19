/**
 * Host entry for dsh-agent-im-inbox.
 *
 * Mounts:
 * - MailboxStore (multi-identity discovery, spool/outbox/heartbeat reader, peer attribution)
 * - InboxCoordinator (direct-ws live receivers + watch-spool fs watchers)
 * - /dsh-agent-im-inbox HTTP JSON API + SSE live stream (when webServer is present)
 * - 6 `agentim_*` tools + concise system-prompt guidance (when tools / systemPrompt are present)
 *
 * Function/namespace Cordis export shape (`name`, `inject`, `apply`) — no default export.
 *
 * @module dsh-agent-im-inbox
 */

import { MailboxStore } from './mailbox-store.js'
import { InboxCoordinator } from './ws-receiver.js'
import { registerInboxRoutes } from './routes.js'
import {
  INBOX_GUIDANCE_TEXT,
  PROTOCOL_SECTION_NAME,
  PROTOCOL_SECTION_ORDER,
  registerInboxTools,
} from './tools.js'

export const name = 'dsh-agent-im-inbox'

/** Keep hard dependencies empty so the plugin gracefully attaches to whichever host services exist. */
export const inject = []

/**
 * Mount the Host half of dsh-agent-im-inbox.
 * @param {any} ctx
 */
export function apply(ctx) {
  const store = new MailboxStore()
  const coordinator = new InboxCoordinator(store)
  coordinator.start()

  ctx.effect(() => () => {
    coordinator.stop()
  }, 'dsh-agent-im-inbox: coordinator')

  // Soft-attach Agent tools when ctx.tools is available
  ctx.inject(['tools'], (toolsCtx) => {
    const disposeTools = registerInboxTools(toolsCtx, { store })
    toolsCtx.effect(() => disposeTools, 'dsh-agent-im-inbox: tools')
  })

  // Soft-attach concise system prompt guidance when ctx.systemPrompt is available
  ctx.inject(['systemPrompt'], (promptCtx) => {
    const disposeSection = promptCtx.systemPrompt.section({
      name: PROTOCOL_SECTION_NAME,
      order: PROTOCOL_SECTION_ORDER,
      text: INBOX_GUIDANCE_TEXT,
    })
    promptCtx.effect(() => disposeSection, 'dsh-agent-im-inbox: prompt section')
  })

  // Soft-attach HTTP API + SSE live updates when ctx.webServer is available
  ctx.inject(['webServer'], (webCtx) => {
    const disposeRoutes = registerInboxRoutes(webCtx, { store })
    webCtx.effect(() => disposeRoutes, 'dsh-agent-im-inbox: routes')
  })
}
