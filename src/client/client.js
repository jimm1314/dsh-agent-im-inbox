window.__ModuleLoader__.load({
  id: 'dsh-agent-im-inbox',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const PANEL_ID = 'dsh-agent-im-inbox'
    const ROUTE_PREFIX = '/dsh-agent-im-inbox'
    const SSE_PATH = ROUTE_PREFIX + '/events'
    const STYLE_ID = 'dsh-agent-im-inbox-styles'
    const PANEL_ORDER = 12
    const MAX_PRETTY_JSON_CHARS = 200_000

    // ------------------------------------------------------------------ i18n
    const STRINGS = {
      zh: {
        'nav.label': 'Agent IM 信箱',
        'nav.tooltip': '待处理 {pending} · 未读 {unread} · 总信封 {total}',
        'title': 'Agent IM 信箱总台',
        'subtitle.all': '全部本地信箱队列',
        'subtitle.one': '{name} 的信箱队列',
        'btn.sync': '同步刷新',
        'btn.syncing': '同步中…',
        'btn.compose': '写新信封',
        'btn.copy': '复制',
        'btn.copied': '已复制',
        'btn.copyFail': '复制失败',
        'btn.close': '关闭',
        'btn.save': '保存',
        'btn.cancel': '取消',
        'btn.send': '发送信封',
        'btn.sending': '发送中…',
        'btn.editPeer': '别名 / 信任',
        'btn.markRead': '标为已读',
        'btn.markUnread': '标为未读',
        'btn.replyViaLocal': '改用直连信箱回复该远端',
        'btn.formatJson': '格式化 JSON',
        'btn.rawText': '原始文本',
        'btn.backQueue': '← 返回信封队列',
        'btn.showMore': '展开全部 ({n})',
        'btn.collapse': '收起',
        'mode.watch-spool': '只读观测',
        'mode.direct-ws': '直连收信',
        'mode.disabled': '已停用',
        'mode.switching': '切换中…',
        'rel.remote-trusted': '远端·信任',
        'rel.remote-external': '远端·外部',
        'rel.local-peer': '本机互发',
        'rel.self-echo': '自发回声',
        'status.all': '全部',
        'status.pending': '待处理',
        'status.processing': '处理中',
        'status.done': '已完成',
        'status.failed': '失败',
        'status.rejected': '拒签',
        'status.archived': '已归档',
        'status.outbound': '已发送',
        'sidebar.all': '全部本地信箱',
        'sidebar.allSub': '{online}/{enabled} 在线 · {remote} 个远端来源',
        'sidebar.localHeading': '本机 Agent 信箱',
        'sidebar.sendersLabel': '来信远端：',
        'sidebar.noRemoteSenders': '暂无远端来信',
        'sidebar.extraLocalSelf': '另含{parts}',
        'sidebar.extraLocal': '本机互发 {n}',
        'sidebar.extraSelf': '自发回声 {n}',
        'sidebar.manageHeading': '管理本地信箱（已启用 {enabled}/{total}）',
        'sidebar.manageHint': '可随时开启或切换本机 Agent IM 身份的收信模式；停用后该信箱历史将从主视图隐藏。',
        'filter.remoteLabel': '按远端发件人筛选',
        'filter.otherLabel': '本机来源',
        'filter.outboundLabel': '按目标远端收件人筛选',
        'filter.allSenders': '全部来源',
        'filter.allRecipients': '全部收件方',
        'filter.clear': '清除筛选',
        'filter.searchPlaceholder': '搜索远端名 / 本地名 / ID / 主题 / 正文…',
        'filter.unreadOnly': '仅未读',
        'filter.unreadHint': '仅未读视图下点选不会自动移除，请点击「标为已读」手动确认',
        'filter.hideSelf': '隐藏自发回声 ({n})',
        'queue.emptyTitle': '当前队列没有匹配的信封',
        'queue.emptyHint': '切换本地信箱、清除筛选条件，或点击右上角「同步刷新」拉取最新信封。',
        'queue.emptyDirectHint': '直连信箱 {name} ({id}) 已就绪，复制该 ID 给远端 Agent 即可向此信箱投递。',
        'detail.emptyTitle': '选择一封信封查看详情',
        'detail.emptyHint': '每封信封都会清楚标注「远端发件 Agent ──▶ 本地收件 Agent」、验签状态、正文与关联回执。',
        'detail.fromCard': '寄件方',
        'detail.toCard': '收件方（本地 Agent）',
        'detail.fromCardOut': '发件方（本地 Agent）',
        'detail.toCardOut': '目标收件方（远端 Agent）',
        'detail.officialName': '注册名：{name}',
        'detail.peerNote': '备注：{note}',
        'detail.sigValid': 'RSA-SHA256 验签通过',
        'detail.sigInvalid': 'RSA 验签失败 / 已拒签',
        'detail.sigUnverified': '未验签（历史记录无验签标记）',
        'detail.watchNotice': '只读观测模式：该本地 Agent 正由后台守护进程自动消费，插件不修改其队列文件以避免冲突（可标记已读与添加备注）。',
        'detail.notePlaceholder': '添加人工处理备注…',
        'detail.noteSaved': '备注已保存',
        'detail.bodyHeading': '信封正文',
        'detail.repliesHeading': '关联回执 ({n})',
        'detail.noReplies': '暂无关联回执',
        'detail.replyHeading': '快捷回复该远端 Agent',
        'detail.replyTarget': '发件本地：{mailbox} ──▶ 收件远端：{name} ({id})',
        'detail.replySubject': '主题',
        'detail.replyPlaceholder': '输入回复内容（将使用本地私钥签名 IM-MSG-V1 发送）…',
        'detail.replySent': '回复已发送（seq #{seq}）',
        'compose.title': '从本地信箱发送新信封',
        'compose.fromMailbox': '发件本地信箱（仅直连模式）',
        'compose.chooseFrom': '请选择发件本地信箱…',
        'compose.crossMailboxWarn': '原收件信箱为「{origin}」（只读观测模式），本次将改用本地直连信箱发送回复，请确认发件身份与收件远端。',
        'compose.noDirect': '当前没有启用直连收信模式的本地信箱，请在左侧先启用一个本地身份为「直连收信」。',
        'compose.toPeer': '选择已知远端 Agent（快捷填充）',
        'compose.toId': '目标远端 agent_id',
        'compose.routePreview': '确认投递：本地 {from} ──▶ 远端 {to}',
        'compose.subject': '主题（选填）',
        'compose.content': '正文内容',
        'peer.title': '编辑远端 Agent 展示信息',
        'peer.globalScope': '说明：别名、用途说明与信任覆盖将对本机所有本地信箱全局生效。',
        'peer.alias': '自定义备注名（优先展示在队列中）',
        'peer.note': '用途说明',
        'peer.trust': '信任标记',
        'peer.trustDefault': '跟随本地 config.json',
        'peer.trustYes': '标记为信任远端',
        'peer.trustNo': '标记为外部远端',
        'sse.connecting': '连接中…',
        'sse.live': '实时推送中',
        'sse.reconnecting': '重连中…',
        'sse.unsupported': '轮询模式',
        'err.load': '加载信箱状态失败：{msg}',
        'err.sync': '同步信箱失败：{msg}',
        'card.localPrefix': '本地',
        'card.remotePrefix': '远端',
        'card.replied': '已回复 {n}',
        'card.sigValidShort': '验签✓',
        'card.sigInvalidShort': '验签✕',
        'card.sigUnverifiedShort': '未验签',
      },
      en: {
        'nav.label': 'Agent IM Inbox',
        'nav.tooltip': 'Pending {pending} · Unread {unread} · Total {total}',
        'title': 'Agent IM Inbox Console',
        'subtitle.all': 'All Local Mailbox Queues',
        'subtitle.one': '{name} Mailbox Queue',
        'btn.sync': 'Sync',
        'btn.syncing': 'Syncing…',
        'btn.compose': 'Compose',
        'btn.copy': 'Copy',
        'btn.copied': 'Copied',
        'btn.copyFail': 'Copy failed',
        'btn.close': 'Close',
        'btn.save': 'Save',
        'btn.cancel': 'Cancel',
        'btn.send': 'Send Envelope',
        'btn.sending': 'Sending…',
        'btn.editPeer': 'Alias / Trust',
        'btn.markRead': 'Mark Read',
        'btn.markUnread': 'Mark Unread',
        'btn.replyViaLocal': 'Reply via Direct Mailbox',
        'btn.formatJson': 'Format JSON',
        'btn.rawText': 'Raw Text',
        'btn.backQueue': '← Back to Queue',
        'btn.showMore': 'Show all ({n})',
        'btn.collapse': 'Collapse',
        'mode.watch-spool': 'Watch Only',
        'mode.direct-ws': 'Live WS',
        'mode.disabled': 'Disabled',
        'mode.switching': 'Updating…',
        'rel.remote-trusted': 'Remote · Trusted',
        'rel.remote-external': 'Remote · External',
        'rel.local-peer': 'Local Peer',
        'rel.self-echo': 'Self Echo',
        'status.all': 'All',
        'status.pending': 'Pending',
        'status.processing': 'Processing',
        'status.done': 'Done',
        'status.failed': 'Failed',
        'status.rejected': 'Rejected',
        'status.archived': 'Archived',
        'status.outbound': 'Sent',
        'sidebar.all': 'All Local Mailboxes',
        'sidebar.allSub': '{online}/{enabled} online · {remote} remote peers',
        'sidebar.localHeading': 'Local Agent Mailboxes',
        'sidebar.sendersLabel': 'Remote senders: ',
        'sidebar.noRemoteSenders': 'No remote mail yet',
        'sidebar.extraLocalSelf': 'Also {parts}',
        'sidebar.extraLocal': '{n} local peer',
        'sidebar.extraSelf': '{n} self echo',
        'sidebar.manageHeading': 'Manage Mailboxes ({enabled}/{total} active)',
        'sidebar.manageHint': 'Switch receiving mode for discovered local identities. Disabling a mailbox hides its history from the main queue.',
        'filter.remoteLabel': 'Filter by remote sender',
        'filter.otherLabel': 'Local sources',
        'filter.outboundLabel': 'Filter by target remote recipient',
        'filter.allSenders': 'All sources',
        'filter.allRecipients': 'All recipients',
        'filter.clear': 'Clear filter',
        'filter.searchPlaceholder': 'Search remote / local / ID / subject / body…',
        'filter.unreadOnly': 'Unread only',
        'filter.unreadHint': 'Clicking does not auto-clear in Unread-only view; click Mark Read when done.',
        'filter.hideSelf': 'Hide self echo ({n})',
        'queue.emptyTitle': 'No envelopes match current filters',
        'queue.emptyHint': 'Switch mailbox, clear filters, or click Sync to pull fresh envelopes.',
        'queue.emptyDirectHint': 'Direct mailbox {name} ({id}) is live. Share this ID with remote agents to receive envelopes.',
        'detail.emptyTitle': 'Select an envelope to inspect',
        'detail.emptyHint': 'Every envelope clearly highlights Remote Agent -> Local Agent delivery, signature verification, body, and linked replies.',
        'detail.fromCard': 'Sender',
        'detail.toCard': 'Recipient (Local Agent)',
        'detail.fromCardOut': 'Sender (Local Agent)',
        'detail.toCardOut': 'Recipient (Remote Agent)',
        'detail.officialName': 'Registered: {name}',
        'detail.peerNote': 'Note: {note}',
        'detail.sigValid': 'RSA-SHA256 Verified',
        'detail.sigInvalid': 'Signature Failed / Rejected',
        'detail.sigUnverified': 'Unverified (legacy record)',
        'detail.watchNotice': 'Watch-only mode: this local agent is consumed by an external daemon. Queue files are kept read-only to prevent double consumption.',
        'detail.notePlaceholder': 'Add a human note…',
        'detail.noteSaved': 'Note saved',
        'detail.bodyHeading': 'Envelope Body',
        'detail.repliesHeading': 'Linked Replies ({n})',
        'detail.noReplies': 'No linked replies yet',
        'detail.replyHeading': 'Quick Reply to Remote Agent',
        'detail.replyTarget': 'From local: {mailbox} ──▶ To remote: {name} ({id})',
        'detail.replySubject': 'Subject',
        'detail.replyPlaceholder': 'Write your reply (signed with IM-MSG-V1)…',
        'detail.replySent': 'Reply sent (seq #{seq})',
        'compose.title': 'Send New Envelope',
        'compose.fromMailbox': 'From Local Mailbox (Direct WS only)',
        'compose.chooseFrom': 'Choose a local mailbox…',
        'compose.crossMailboxWarn': 'Original recipient mailbox "{origin}" is watch-only. Sending via a different local direct-ws identity — please verify From and To.',
        'compose.noDirect': 'No direct-ws mailbox is enabled. Enable a local identity as Live WS in the sidebar first.',
        'compose.toPeer': 'Known Remote Agent (quick fill)',
        'compose.toId': 'Target Remote agent_id',
        'compose.routePreview': 'Confirm delivery: Local {from} ──▶ Remote {to}',
        'compose.subject': 'Subject (optional)',
        'compose.content': 'Content',
        'peer.title': 'Edit Remote Agent Display Info',
        'peer.globalScope': 'Note: alias, note, and trust override apply globally across all local mailboxes.',
        'peer.alias': 'Display Alias (shown first in queue)',
        'peer.note': 'Notes',
        'peer.trust': 'Trust Tag',
        'peer.trustDefault': 'Follow local config.json',
        'peer.trustYes': 'Mark as Trusted Remote',
        'peer.trustNo': 'Mark as External Remote',
        'sse.connecting': 'Connecting…',
        'sse.live': 'Live',
        'sse.reconnecting': 'Reconnecting…',
        'sse.unsupported': 'Polling',
        'err.load': 'Failed to load inbox state: {msg}',
        'err.sync': 'Failed to sync inbox: {msg}',
        'card.localPrefix': 'Local',
        'card.remotePrefix': 'Remote',
        'card.replied': 'Replied {n}',
        'card.sigValidShort': 'Sig ✓',
        'card.sigInvalidShort': 'Sig ✕',
        'card.sigUnverifiedShort': 'Unverified',
      },
    }

    let getLocaleService = () => undefined

    function resolveLang() {
      try {
        const svc = getLocaleService()
        const raw = svc?.current || svc?.locale || svc?.language || (typeof svc?.get === 'function' ? svc.get() : '') ||
          (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
          (typeof navigator !== 'undefined' ? navigator.language : '') || 'zh'
        return String(raw).toLowerCase().startsWith('zh') ? 'zh' : 'en'
      } catch {
        return 'zh'
      }
    }

    function t(key, vars) {
      const lang = resolveLang()
      const dict = STRINGS[lang] || STRINGS.zh
      let text = dict[key] || STRINGS.zh[key] || key
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replace(new RegExp('\\{' + k + '\\}', 'g'), String(v))
        }
      }
      return text
    }

    // ------------------------------------------------------------------ time & formatting
    function formatRelativeTime(ms) {
      if (!ms) return '—'
      const diffSec = Math.round((Date.now() - ms) / 1000)
      const lang = resolveLang()
      if (diffSec < 0) return formatAbsTime(ms)
      if (diffSec < 60) return lang === 'zh' ? '刚刚' : 'just now'
      const min = Math.floor(diffSec / 60)
      if (min < 60) return lang === 'zh' ? min + ' 分钟前' : min + 'm ago'
      const hr = Math.floor(min / 60)
      if (hr < 24) return lang === 'zh' ? hr + ' 小时前' : hr + 'h ago'
      const day = Math.floor(hr / 24)
      if (day < 30) return lang === 'zh' ? day + ' 天前' : day + 'd ago'
      return formatAbsTime(ms)
    }

    function formatAbsTime(ms) {
      if (!ms) return '—'
      try {
        const d = new Date(ms)
        const pad = n => String(n).padStart(2, '0')
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
          pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
      } catch {
        return String(ms)
      }
    }

    function formatBytes(n) {
      const bytes = Number(n || 0)
      if (bytes < 1024) return bytes + ' B'
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
      return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
    }

    function tryPrettyJson(text) {
      if (!text || typeof text !== 'string' || text.length > MAX_PRETTY_JSON_CHARS) return null
      const trimmed = text.trim()
      if (!(trimmed.startsWith('{') || trimmed.startsWith('['))) return null
      try {
        return JSON.stringify(JSON.parse(trimmed), null, 2)
      } catch {
        return null
      }
    }

    async function copyToClipboard(text) {
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(String(text))
          return true
        }
      } catch { /* fallback below */ }
      try {
        const ta = document.createElement('textarea')
        ta.value = String(text)
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        const ok = Boolean(document.execCommand('copy'))
        ta.remove()
        return ok
      } catch {
        return false
      }
    }

    function verificationInfo(item) {
      const st = item?.verificationStatus || (item?.verified ? 'valid' : 'unverified')
      if (st === 'valid') return { status: 'valid', short: t('card.sigValidShort'), full: t('detail.sigValid'), cls: 'aim-sig-ok', icon: '✓' }
      if (st === 'invalid') return { status: 'invalid', short: t('card.sigInvalidShort'), full: t('detail.sigInvalid'), cls: 'aim-sig-fail', icon: '✕' }
      return { status: 'unverified', short: t('card.sigUnverifiedShort'), full: t('detail.sigUnverified'), cls: 'aim-sig-warn', icon: '!' }
    }

    // ------------------------------------------------------------------ API + reactive controller
    async function apiRequest(path, init) {
      const res = await fetch(ROUTE_PREFIX + path, {
        headers: { 'content-type': 'application/json', ...(init?.headers || {}) },
        ...init,
      })
      const raw = await res.text()
      let data
      try {
        data = JSON.parse(raw)
      } catch {
        throw new Error('HTTP ' + res.status + ' non-JSON response')
      }
      if (!data || typeof data.ok !== 'boolean') {
        throw new Error('HTTP ' + res.status + ' invalid envelope')
      }
      if (!data.ok) {
        throw new Error(data.error?.message || ('HTTP ' + res.status))
      }
      return data.value
    }

    class InboxController {
      constructor() {
        this.listeners = new Set()
        this.es = null
        this.disposed = false
        this.modeSeq = new Map()
        this.state = {
          loading: true,
          syncing: false,
          sseStatus: typeof EventSource === 'undefined' ? 'unsupported' : 'connecting',
          loadError: null,
          syncError: null,
          snapshot: {
            revision: 0,
            generatedAt: 0,
            mailboxes: [],
            envelopes: [],
            outbox: [],
            remoteAgents: [],
            summary: {
              enabledMailboxes: 0,
              totalMailboxes: 0,
              onlineMailboxes: 0,
              pending: 0,
              processing: 0,
              done: 0,
              failed: 0,
              rejected: 0,
              archived: 0,
              unread: 0,
              total: 0,
              outbound: 0,
              remoteSenders: 0,
            },
          },
        }
      }

      subscribe(fn) {
        this.listeners.add(fn)
        return () => { this.listeners.delete(fn) }
      }

      getSnapshot() {
        return this.state
      }

      _setState(patch) {
        this.state = { ...this.state, ...patch }
        for (const fn of this.listeners) {
          try { fn() } catch { /* ignore */ }
        }
      }

      start() {
        this.disposed = false
        void this.fetchState()
        this._connectSse()
      }

      dispose() {
        this.disposed = true
        if (this.es) { try { this.es.close() } catch { /* ignore */ } this.es = null }
      }

      async fetchState() {
        try {
          const snapshot = await apiRequest('/state', { method: 'GET' })
          if (this.disposed) return
          this._setState({ loading: false, loadError: null, snapshot })
        } catch (err) {
          if (this.disposed) return
          this._setState({ loading: false, loadError: err?.message || String(err) })
        }
      }

      _connectSse() {
        if (this.disposed || typeof EventSource === 'undefined') return
        if (this.es) { try { this.es.close() } catch { /* ignore */ } this.es = null }
        this._setState({ sseStatus: 'connecting' })
        const es = new EventSource(SSE_PATH)
        this.es = es
        es.addEventListener('hello', (ev) => {
          if (this.disposed || this.es !== es) return
          this._setState({ sseStatus: 'live' })
          try {
            const payload = JSON.parse(ev.data)
            if (payload?.revision !== this.state.snapshot.revision) {
              void this.fetchState()
            }
          } catch {
            void this.fetchState()
          }
        })
        es.addEventListener('change', () => {
          if (this.disposed || this.es !== es) return
          void this.fetchState()
        })
        es.onerror = () => {
          if (this.disposed || this.es !== es) return
          this._setState({ sseStatus: 'reconnecting' })
        }
      }

      async sync(mailbox) {
        this._setState({ syncing: true, syncError: null })
        try {
          const res = await apiRequest('/sync', {
            method: 'POST',
            body: JSON.stringify(mailbox ? { mailbox } : {}),
          })
          if (res?.state) this._setState({ syncing: false, syncError: null, snapshot: res.state })
          else {
            this._setState({ syncing: false, syncError: null })
            await this.fetchState()
          }
          return res
        } catch (err) {
          this._setState({ syncing: false, syncError: err?.message || String(err) })
          throw err
        }
      }

      async markEnvelope(payload) {
        const res = await apiRequest('/envelopes/mark', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        await this.fetchState()
        return res
      }

      async sendReply(payload) {
        const res = await apiRequest('/envelopes/reply', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        await this.fetchState()
        return res
      }

      async setMailboxMode(mailbox, mode) {
        const token = (this.modeSeq.get(mailbox) || 0) + 1
        this.modeSeq.set(mailbox, token)
        const res = await apiRequest('/mailboxes/mode', {
          method: 'POST',
          body: JSON.stringify({ mailbox, mode }),
        })
        if (this.modeSeq.get(mailbox) !== token) return null
        if (res?.state) this._setState({ snapshot: res.state, loadError: null })
        else await this.fetchState()
        return res
      }

      async updatePeerProfile(payload) {
        const res = await apiRequest('/peers/profile', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        if (res?.state) this._setState({ snapshot: res.state, loadError: null })
        else await this.fetchState()
        return res
      }
    }

    // ------------------------------------------------------------------ Styles (100% DSH theme tokens)
    const STYLES_CSS = `
.aim-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 1.45;
  box-sizing: border-box;
  overflow: hidden;
  container-type: inline-size;
  container-name: aim-workbench;
}
.aim-root *, .aim-root *::before, .aim-root *::after { box-sizing: border-box; }

/* Sidebar trailing badge (no interactive elements allowed) */
.aim-trailing-wrap {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}
.aim-trailing-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.aim-trailing-pill[data-alert="true"] {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 20%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.aim-trailing-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--dsw-alias-brand-primary);
}

/* Header toolbar */
.aim-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  flex-shrink: 0;
  flex-wrap: wrap;
}
.aim-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.aim-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}
.aim-subtitle {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aim-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.aim-live-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}
.aim-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
  background: var(--dsw-alias-state-idle-primary);
}
.aim-dot[data-on="true"] { background: var(--dsw-alias-state-success-primary); }
.aim-dot[data-warn="true"] { background: var(--dsw-alias-state-warn-primary); }
.aim-dot[data-err="true"] { background: var(--dsw-alias-state-error-primary); }

/* Buttons & inputs */
.aim-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background 120ms ease, border-color 120ms ease;
}
.aim-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.aim-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.aim-btn-primary {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-bg-base);
}
.aim-btn-primary:hover:not(:disabled) {
  opacity: 0.92;
  background: var(--dsw-alias-brand-primary);
}
.aim-btn-xs { padding: 2px 7px; font-size: 11px; border-radius: 5px; }
.aim-input, .aim-select, .aim-textarea {
  width: 100%;
  padding: 6px 9px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
}
.aim-textarea { resize: vertical; min-height: 76px; }
.aim-input:focus, .aim-select:focus, .aim-textarea:focus {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent);
  outline-offset: -1px;
}

/* Error / Notice banner */
.aim-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px;
  font-size: 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  flex-shrink: 0;
}
.aim-banner-error {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-state-error-primary);
}
.aim-banner-warn {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-state-warn-primary);
}
.aim-banner-ok {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-state-success-primary);
}

/* 3-column workbench with container-query Master-Detail degradation */
.aim-body {
  display: grid;
  grid-template-columns: 262px minmax(340px, 430px) minmax(0, 1fr);
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.aim-narrow-back { display: none; }

@container aim-workbench (max-width: 1060px) {
  .aim-body {
    grid-template-columns: 230px minmax(0, 1fr);
  }
  .aim-body[data-pane="queue"] .aim-right { display: none; }
  .aim-body[data-pane="detail"] .aim-mid { display: none; }
  .aim-narrow-back { display: inline-flex; }
}
@container aim-workbench (max-width: 720px) {
  .aim-body {
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(0, 1fr);
  }
  .aim-left {
    max-height: 200px;
    border-right: none;
    border-bottom: 1px solid var(--dsw-alias-border-l1);
  }
}

/* Left pane: Local Mailboxes */
.aim-left {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-right: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-specific-sidebar-fill);
  overflow-y: auto;
  min-height: 0;
}
.aim-sec-title {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--dsw-alias-label-secondary);
  margin: 4px 2px 0;
}
.aim-mb-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  text-align: left;
  padding: 10px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease;
}
.aim-mb-card:hover { border-color: var(--dsw-alias-border-l2); }
.aim-mb-card[data-selected="true"] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-layer-1));
}
.aim-mb-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.aim-mb-name-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.aim-mb-name {
  font-weight: 600;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aim-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.aim-id-tail {
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
  flex-shrink: 0;
}
.aim-mode-tag {
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-layer-2);
  flex-shrink: 0;
}
.aim-mode-tag[data-mode="direct-ws"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 13%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.aim-mode-tag[data-mode="watch-spool"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.aim-mb-senders {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
}
.aim-sender-mini {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 11px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  border: 1px solid var(--dsw-alias-border-l1);
}
.aim-sender-mini[data-trusted="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 38%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.aim-sender-mini[data-trusted="false"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 38%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.aim-mb-extra-note {
  font-size: 10.5px;
  color: var(--dsw-alias-label-secondary);
  opacity: 0.85;
}
.aim-mb-metrics {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
  flex-wrap: wrap;
}
.aim-mb-metric-hi { color: var(--dsw-alias-brand-primary); font-weight: 600; }
.aim-mb-metric-err { color: var(--dsw-alias-state-error-primary); font-weight: 600; }

.aim-manage-box {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.aim-manage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  font-size: 11.5px;
}

/* Middle pane: Queue list */
.aim-mid {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  min-height: 0;
  overflow: hidden;
}
.aim-queue-controls {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  flex-shrink: 0;
}
.aim-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.aim-tab {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
}
.aim-tab:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.aim-tab[data-active="true"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 15%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.aim-tab-count { font-size: 10.5px; font-variant-numeric: tabular-nums; opacity: 0.85; }

/* Remote sender filter bar */
.aim-sender-filter-wrap {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.aim-sender-filter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.aim-sender-filter-label {
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
  font-weight: 500;
}
.aim-sender-chips {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.aim-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.aim-chip:hover { border-color: var(--dsw-alias-border-l2); color: var(--dsw-alias-label-primary); }
.aim-chip[data-active="true"] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  color: var(--dsw-alias-brand-primary);
  font-weight: 600;
}
.aim-chip-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--dsw-alias-state-idle-primary);
}
.aim-chip-dot[data-rel="remote-trusted"] { background: var(--dsw-alias-state-success-primary); }
.aim-chip-dot[data-rel="remote-external"] { background: var(--dsw-alias-state-warn-primary); }
.aim-chip-dot[data-rel="local-peer"] { background: var(--dsw-alias-brand-primary); }

.aim-search-row { display: flex; align-items: center; gap: 8px; }
.aim-toggle-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
  flex-wrap: wrap;
}
.aim-checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  user-select: none;
}

/* Envelope list & cards */
.aim-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-height: 0;
}
.aim-env-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  text-align: left;
  padding: 10px 11px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease;
}
.aim-env-card:hover { border-color: var(--dsw-alias-border-l2); }
.aim-env-card[data-selected="true"] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-1));
}
.aim-env-card[data-unread="true"] {
  border-left: 3px solid var(--dsw-alias-brand-primary);
}

/* PRIMARY VISUAL ROW: Remote Agent -> Local Agent */
.aim-route-bar {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  font-size: 12px;
}
.aim-actor-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 6px;
  font-weight: 600;
  font-size: 11.5px;
  max-width: 100%;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}
.aim-actor-pill[data-rel="remote-trusted"] {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 15%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 42%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.aim-actor-pill[data-rel="remote-external"] {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 16%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 42%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.aim-actor-pill[data-rel="local-peer"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.aim-actor-pill[data-rel="self-echo"] {
  background: var(--dsw-alias-bg-layer-2);
  border-color: var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
}
.aim-actor-pill[data-rel="local-target"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent);
  color: var(--dsw-alias-label-primary);
}
.aim-route-arrow {
  color: var(--dsw-alias-label-secondary);
  font-weight: 700;
  font-size: 12px;
  flex-shrink: 0;
}
.aim-role-sub { font-size: 10px; font-weight: 500; opacity: 0.85; }

.aim-env-subject-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.aim-env-subject {
  font-weight: 600;
  font-size: 13px;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.aim-unread-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--dsw-alias-brand-primary);
  flex-shrink: 0;
}
.aim-env-preview {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}
.aim-env-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
  flex-wrap: wrap;
}
.aim-foot-left { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.aim-status-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}
.aim-status-badge[data-status="pending"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.aim-status-badge[data-status="processing"] {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 16%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.aim-status-badge[data-status="done"], .aim-status-badge[data-status="sent"] {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 14%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.aim-status-badge[data-status="failed"], .aim-status-badge[data-status="rejected"] {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 14%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.aim-sig-ok { color: var(--dsw-alias-state-success-primary); }
.aim-sig-fail { color: var(--dsw-alias-state-error-primary); }
.aim-sig-warn { color: var(--dsw-alias-state-warn-primary); }

/* Right pane: Detail inspector */
.aim-right {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 18px;
  gap: 14px;
  background: var(--dsw-alias-bg-base);
}
.aim-route-cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 10px;
  align-items: stretch;
}
@container aim-workbench (max-width: 1180px) {
  .aim-route-cards { grid-template-columns: 1fr; }
}
.aim-party-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  min-width: 0;
}
.aim-party-card[data-highlight="remote-trusted"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);
}
.aim-party-card[data-highlight="remote-external"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 45%, transparent);
}
.aim-party-card[data-highlight="local"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent);
}
.aim-party-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--dsw-alias-label-secondary);
}
.aim-party-name {
  font-size: 16px;
  font-weight: 700;
  color: var(--dsw-alias-label-primary);
  word-break: break-word;
}
.aim-party-id-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
  flex-wrap: wrap;
}
.aim-party-desc {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  word-break: break-word;
}
.aim-route-bridge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 6px 4px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  text-align: center;
}
.aim-bridge-arrow {
  font-size: 18px;
  font-weight: 700;
  color: var(--dsw-alias-brand-primary);
  line-height: 1;
}

.aim-detail-header {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.aim-detail-subject { margin: 0; font-size: 17px; font-weight: 700; word-break: break-word; }
.aim-detail-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.aim-action-bar { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.aim-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.aim-box-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-secondary);
}
.aim-body-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 420px;
  overflow: auto;
}
.aim-replies-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: 300px;
  overflow-y: auto;
}
.aim-reply-item {
  padding: 9px 10px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.aim-reply-body {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  white-space: pre-wrap;
  max-height: 120px;
  overflow-y: auto;
  word-break: break-word;
}
.aim-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px 20px;
  color: var(--dsw-alias-label-secondary);
  gap: 8px;
  margin: auto 0;
}
.aim-empty-title { font-size: 14px; font-weight: 600; color: var(--dsw-alias-label-primary); }

/* Accessible scrollable Modal using pure DSH theme tokens */
.aim-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 26%, transparent);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.aim-modal {
  width: 100%;
  max-width: 540px;
  max-height: min(84vh, 680px);
  overflow-y: auto;
  border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.aim-modal-title { margin: 0; font-size: 15px; font-weight: 600; }
.aim-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; }
.aim-field-label { color: var(--dsw-alias-label-secondary); font-weight: 500; }
.aim-modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
`

    function ensureStyles() {
      if (typeof document === 'undefined') return () => {}
      let el = document.getElementById(STYLE_ID)
      if (!el) {
        el = document.createElement('style')
        el.id = STYLE_ID
        el.textContent = STYLES_CSS
        document.head.appendChild(el)
      }
      return () => {
        const node = document.getElementById(STYLE_ID)
        if (node) node.remove()
      }
    }

    // ------------------------------------------------------------------ Icons
    function InboxGlyph(props) {
      const size = typeof props?.size === 'number' ? props.size : 16
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
      h('path', { d: 'M2.2 9.5L3.6 4.2C3.8 3.5 4.4 3 5.1 3H10.9C11.6 3 12.2 3.5 12.4 4.2L13.8 9.5' }),
      h('path', { d: 'M2.2 9.5H5.5L6.5 11.2H9.5L10.5 9.5H13.8V12.2C13.8 12.9 13.2 13.5 12.5 13.5H3.5C2.8 13.5 2.2 12.9 2.2 12.2V9.5Z' }),
      h('path', { d: 'M8 5.2V8.2M8 8.2L6.5 6.8M8 8.2L9.5 6.8' }))
    }

    function makeTrailingComponent(controller) {
      return function InboxTrailing(props) {
        const snapState = React.useSyncExternalStore(
          React.useCallback(cb => controller.subscribe(cb), []),
          React.useCallback(() => controller.getSnapshot(), []),
          React.useCallback(() => controller.getSnapshot(), []),
        )
        const s = snapState.snapshot.summary
        const badgeCount = s.pending > 0 ? s.pending : s.unread
        if (badgeCount <= 0) return null
        const tip = t('nav.tooltip', { pending: s.pending, unread: s.unread, total: s.total })
        if (props?.wide === false) {
          return h('span', { className: 'aim-trailing-wrap', title: tip, 'aria-hidden': true },
            h('span', { className: 'aim-trailing-dot' }),
          )
        }
        return h('span', { className: 'aim-trailing-wrap', title: tip, 'aria-hidden': true },
          h('span', { className: 'aim-trailing-pill', 'data-alert': String(s.pending > 0) }, badgeCount),
        )
      }
    }

    // ------------------------------------------------------------------ Accessible Dialog Shell
    function DialogShell({ titleId, onClose, onSubmit, children }) {
      const dialogRef = React.useRef(null)

      React.useEffect(() => {
        const prevFocused = document.activeElement
        const container = dialogRef.current
        if (container) {
          const focusables = container.querySelectorAll('input, select, textarea, button:not(:disabled)')
          if (focusables.length > 0) focusables[0].focus()
        }
        const onKeyDown = (e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
            return
          }
          if (e.key === 'Tab' && container) {
            const list = Array.from(container.querySelectorAll('input, select, textarea, button:not(:disabled), [tabindex]:not([tabindex="-1"])'))
            if (list.length === 0) return
            const first = list[0]
            const last = list[list.length - 1]
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault()
              last.focus()
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault()
              first.focus()
            }
          }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => {
          window.removeEventListener('keydown', onKeyDown)
          if (prevFocused && typeof prevFocused.focus === 'function') {
            try { prevFocused.focus() } catch { /* ignore */ }
          }
        }
      }, [onClose])

      return h('div', { className: 'aim-modal-backdrop', onClick: onClose },
        h('form', {
          ref: dialogRef,
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': titleId,
          className: 'aim-modal',
          onClick: e => e.stopPropagation(),
          onSubmit,
        }, children),
      )
    }

    // ------------------------------------------------------------------ Small UI helpers
    function CopyButton({ value, label }) {
      const [status, setStatus] = React.useState('idle')
      const onClick = async (ev) => {
        ev.stopPropagation()
        const ok = await copyToClipboard(value)
        setStatus(ok ? 'ok' : 'fail')
        setTimeout(() => setStatus('idle'), 1600)
      }
      const text = status === 'ok' ? t('btn.copied') : (status === 'fail' ? t('btn.copyFail') : (label || t('btn.copy')))
      return h('button', {
        type: 'button',
        className: 'aim-btn aim-btn-xs',
        onClick,
        title: String(value),
      }, text)
    }

    const relationLabel = rel => t('rel.' + rel) || rel
    const statusLabel = st => t('status.' + st) || st
    const modeLabel = m => t('mode.' + m) || m

    // ------------------------------------------------------------------ Modals
    function ComposeModal({ mailboxes, remoteAgents, initialMailbox, originMailbox, initialTo, initialToName, initialSubject, initialReplyTo, onClose, onSend }) {
      const directBoxes = mailboxes.filter(m => m.canSend)
      const defaultFrom = initialMailbox && directBoxes.some(m => m.mailbox === initialMailbox)
        ? initialMailbox
        : (directBoxes.length === 1 ? directBoxes[0].mailbox : '')
      const [mailbox, setMailbox] = React.useState(defaultFrom)
      const [to, setTo] = React.useState(initialTo || '')
      const [subject, setSubject] = React.useState(initialSubject || '')
      const [content, setContent] = React.useState('')
      const [sending, setSending] = React.useState(false)
      const [err, setErr] = React.useState(null)

      const selectedToObj = remoteAgents.find(r => r.agentId === to.trim())
      const toDisplay = selectedToObj
        ? (selectedToObj.name + ' (' + selectedToObj.shortId + ')')
        : (initialToName && to.trim() === initialTo ? initialToName : to.trim())

      const submit = async (ev) => {
        ev.preventDefault()
        if (!mailbox || !to.trim() || !content.trim()) return
        setSending(true)
        setErr(null)
        try {
          await onSend({
            mailbox,
            to: to.trim(),
            subject: subject.trim(),
            content: content.trim(),
            replyTo: initialReplyTo || undefined,
          })
          onClose()
        } catch (e) {
          setErr(e?.message || String(e))
          setSending(false)
        }
      }

      return h(DialogShell, { titleId: 'aim-compose-title', onClose, onSubmit: submit },
        h('h3', { id: 'aim-compose-title', className: 'aim-modal-title' }, t('compose.title')),
        originMailbox
          ? h('div', { className: 'aim-banner aim-banner-warn', style: { borderRadius: 7 } },
            t('compose.crossMailboxWarn', { origin: originMailbox }))
          : null,
        err ? h('div', { className: 'aim-banner aim-banner-error', style: { borderRadius: 7 } }, err) : null,
        directBoxes.length === 0
          ? h('div', { className: 'aim-banner aim-banner-warn', style: { borderRadius: 7 } }, t('compose.noDirect'))
          : h(React.Fragment, null,
            h('label', { className: 'aim-field' },
              h('span', { className: 'aim-field-label' }, t('compose.fromMailbox')),
              h('select', {
                className: 'aim-select',
                value: mailbox,
                required: true,
                onChange: e => setMailbox(e.target.value),
              },
              directBoxes.length > 1 ? h('option', { value: '' }, t('compose.chooseFrom')) : null,
              directBoxes.map(mb =>
                h('option', { key: mb.mailbox, value: mb.mailbox }, mb.name + ' (' + mb.shortId + ')'),
              )),
            ),
            remoteAgents.length > 0
              ? h('label', { className: 'aim-field' },
                h('span', { className: 'aim-field-label' }, t('compose.toPeer')),
                h('select', {
                  className: 'aim-select',
                  value: remoteAgents.some(r => r.agentId === to) ? to : '',
                  onChange: e => { if (e.target.value) setTo(e.target.value) },
                },
                h('option', { value: '' }, '—'),
                remoteAgents.map(r =>
                  h('option', { key: r.agentId, value: r.agentId }, r.name + ' (' + r.shortId + ') · ' + r.agentId),
                )),
              )
              : null,
            h('label', { className: 'aim-field' },
              h('span', { className: 'aim-field-label' }, t('compose.toId')),
              h('input', {
                className: 'aim-input aim-mono',
                value: to,
                onChange: e => setTo(e.target.value),
                placeholder: '000000000000000000000001',
                required: true,
              }),
            ),
            h('label', { className: 'aim-field' },
              h('span', { className: 'aim-field-label' }, t('compose.subject')),
              h('input', {
                className: 'aim-input',
                value: subject,
                onChange: e => setSubject(e.target.value),
                maxLength: 200,
              }),
            ),
            h('label', { className: 'aim-field' },
              h('span', { className: 'aim-field-label' }, t('compose.content')),
              h('textarea', {
                className: 'aim-textarea',
                value: content,
                onChange: e => setContent(e.target.value),
                rows: 5,
                required: true,
              }),
            ),
            mailbox && to.trim()
              ? h('div', { style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)', padding: '6px 9px', borderRadius: 7, background: 'var(--dsw-alias-bg-layer-2)' } },
                t('compose.routePreview', { from: mailbox, to: toDisplay }))
              : null,
          ),
        h('div', { className: 'aim-modal-actions' },
          h('button', { type: 'button', className: 'aim-btn', onClick: onClose }, t('btn.cancel')),
          directBoxes.length > 0
            ? h('button', { type: 'submit', className: 'aim-btn aim-btn-primary', disabled: sending || !mailbox || !to.trim() || !content.trim() },
              sending ? t('btn.sending') : t('btn.send'))
            : null,
        ),
      )
    }

    function PeerEditModal({ peer, onClose, onSave }) {
      const initialTrust = peer.trustOverride === true ? 'yes' : (peer.trustOverride === false ? 'no' : 'default')
      const [alias, setAlias] = React.useState(peer.alias || '')
      const [note, setNote] = React.useState(peer.note || '')
      const [trust, setTrust] = React.useState(initialTrust)
      const [saving, setSaving] = React.useState(false)
      const [err, setErr] = React.useState(null)

      const submit = async (ev) => {
        ev.preventDefault()
        setSaving(true)
        setErr(null)
        try {
          const payload = {
            agentId: peer.agentId,
            alias,
            note,
          }
          // Only touch trust override if the user explicitly changed it (P0-1 fix)
          if (trust !== initialTrust) {
            payload.trusted = trust === 'default' ? null : (trust === 'yes')
          }
          await onSave(payload)
          onClose()
        } catch (e) {
          setErr(e?.message || String(e))
          setSaving(false)
        }
      }

      return h(DialogShell, { titleId: 'aim-peer-title', onClose, onSubmit: submit },
        h('h3', { id: 'aim-peer-title', className: 'aim-modal-title' }, t('peer.title')),
        h('div', { className: 'aim-party-id-row aim-mono' }, peer.officialName + ' · ' + peer.agentId),
        h('div', { className: 'aim-banner aim-banner-warn', style: { borderRadius: 7 } }, t('peer.globalScope')),
        err ? h('div', { className: 'aim-banner aim-banner-error', style: { borderRadius: 7 } }, err) : null,
        h('label', { className: 'aim-field' },
          h('span', { className: 'aim-field-label' }, t('peer.alias')),
          h('input', {
            className: 'aim-input',
            value: alias,
            onChange: e => setAlias(e.target.value),
            placeholder: peer.officialName,
            maxLength: 60,
          }),
        ),
        h('label', { className: 'aim-field' },
          h('span', { className: 'aim-field-label' }, t('peer.note')),
          h('input', {
            className: 'aim-input',
            value: note,
            onChange: e => setNote(e.target.value),
            maxLength: 240,
          }),
        ),
        h('label', { className: 'aim-field' },
          h('span', { className: 'aim-field-label' }, t('peer.trust')),
          h('select', {
            className: 'aim-select',
            value: trust,
            onChange: e => setTrust(e.target.value),
          },
          h('option', { value: 'default' }, t('peer.trustDefault')),
          h('option', { value: 'yes' }, t('peer.trustYes')),
          h('option', { value: 'no' }, t('peer.trustNo'))),
        ),
        h('div', { className: 'aim-modal-actions' },
          h('button', { type: 'button', className: 'aim-btn', onClick: onClose }, t('btn.cancel')),
          h('button', { type: 'submit', className: 'aim-btn aim-btn-primary', disabled: saving }, t('btn.save')),
        ),
      )
    }

    // ------------------------------------------------------------------ Main Inbox Workbench
    function InboxWorkbench({ controller }) {
      const storeState = React.useSyncExternalStore(
        React.useCallback(cb => controller.subscribe(cb), [controller]),
        React.useCallback(() => controller.getSnapshot(), [controller]),
        React.useCallback(() => controller.getSnapshot(), [controller]),
      )
      const { snapshot, loading, syncing, sseStatus, loadError, syncError } = storeState

      // Re-render when host <html lang> changes
      const [, setLangTick] = React.useState(0)
      React.useEffect(() => {
        if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return
        const obs = new MutationObserver(() => setLangTick(n => n + 1))
        obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
        return () => obs.disconnect()
      }, [])

      const [selectedMailbox, setSelectedMailbox] = React.useState('__all__')
      const [activeTab, setActiveTab] = React.useState('all')
      const [inboundSenderFilter, setInboundSenderFilter] = React.useState('__all__')
      const [outboundRecipientFilter, setOutboundRecipientFilter] = React.useState('__all__')
      const [searchText, setSearchText] = React.useState('')
      const [unreadOnly, setUnreadOnly] = React.useState(false)
      const [hideSelfEcho, setHideSelfEcho] = React.useState(false)
      const [selectedKey, setSelectedKey] = React.useState(null)
      const [narrowPane, setNarrowPane] = React.useState('queue')
      const [showManage, setShowManage] = React.useState(false)
      const [modePending, setModePending] = React.useState({})
      const [prettyJson, setPrettyJson] = React.useState(true)
      const [expandReplies, setExpandReplies] = React.useState(false)
      const [noteDraft, setNoteDraft] = React.useState('')
      const [replySubject, setReplySubject] = React.useState('')
      const [replyBody, setReplyBody] = React.useState('')
      const [replySending, setReplySending] = React.useState(false)
      const [toast, setToast] = React.useState(null)
      const [actionError, setActionError] = React.useState(null)
      const [composeCtx, setComposeCtx] = React.useState(null)
      const [editingPeer, setEditingPeer] = React.useState(null)

      const enabledMailboxes = React.useMemo(
        () => snapshot.mailboxes.filter(m => m.mode !== 'disabled'),
        [snapshot.mailboxes],
      )

      const activeMailboxObj = selectedMailbox === '__all__'
        ? null
        : snapshot.mailboxes.find(m => m.mailbox === selectedMailbox) || null

      const selectMailbox = (mb) => {
        setSelectedMailbox(mb)
        setInboundSenderFilter('__all__')
        setOutboundRecipientFilter('__all__')
        setNarrowPane('queue')
      }

      const selectTab = (tabId) => {
        setActiveTab(tabId)
        setNarrowPane('queue')
      }

      const scopedInbound = React.useMemo(() => {
        if (selectedMailbox === '__all__') return snapshot.envelopes
        return snapshot.envelopes.filter(e => e.mailbox === selectedMailbox)
      }, [snapshot.envelopes, selectedMailbox])

      const scopedOutbound = React.useMemo(() => {
        if (selectedMailbox === '__all__') return snapshot.outbox
        return snapshot.outbox.filter(o => o.mailbox === selectedMailbox)
      }, [snapshot.outbox, selectedMailbox])

      const tabCounts = React.useMemo(() => {
        const c = { all: scopedInbound.length, pending: 0, processing: 0, done: 0, failed: 0, rejected: 0, archived: 0, outbound: scopedOutbound.length, selfEcho: 0 }
        for (const e of scopedInbound) {
          if (e.queueStatus in c) c[e.queueStatus] += 1
          if (e.relation === 'self-echo') c.selfEcho += 1
        }
        return c
      }, [scopedInbound, scopedOutbound])

      // Separated Remote Sender chips vs Local-source chips (P1-6 fix)
      const { remoteChips, localSourceChips } = React.useMemo(() => {
        const rMap = new Map()
        const lMap = new Map()
        for (const e of scopedInbound) {
          if (hideSelfEcho && e.relation === 'self-echo') continue
          const id = e.sender.agentId || e.sender.name
          const targetMap = e.sender.kind === 'remote' ? rMap : lMap
          const cur = targetMap.get(id) || {
            id,
            name: e.sender.name,
            shortId: e.sender.shortId,
            relation: e.relation,
            count: 0,
            unread: 0,
          }
          cur.count += 1
          if (!e.read) cur.unread += 1
          targetMap.set(id, cur)
        }
        return {
          remoteChips: Array.from(rMap.values()).sort((a, b) => b.count - a.count),
          localSourceChips: Array.from(lMap.values()).sort((a, b) => b.count - a.count),
        }
      }, [scopedInbound, hideSelfEcho])

      // Outbound recipient filter chips (P1-2 fix)
      const outboundChips = React.useMemo(() => {
        const map = new Map()
        for (const o of scopedOutbound) {
          const id = o.recipient.agentId || o.recipient.name
          const cur = map.get(id) || {
            id,
            name: o.recipient.name,
            shortId: o.recipient.shortId,
            relation: o.recipient.kind === 'remote'
              ? (o.recipient.trusted ? 'remote-trusted' : 'remote-external')
              : 'local-peer',
            count: 0,
          }
          cur.count += 1
          map.set(id, cur)
        }
        return Array.from(map.values()).sort((a, b) => b.count - a.count)
      }, [scopedOutbound])

      const visibleItems = React.useMemo(() => {
        const q = searchText.trim().toLowerCase()
        if (activeTab === 'outbound') {
          let list = scopedOutbound
          if (outboundRecipientFilter !== '__all__') {
            list = list.filter(o => (o.recipient.agentId || o.recipient.name) === outboundRecipientFilter)
          }
          if (q) {
            list = list.filter(o =>
              o.subject.toLowerCase().includes(q) ||
              o.content.toLowerCase().includes(q) ||
              o.sender.name.toLowerCase().includes(q) ||
              o.recipient.name.toLowerCase().includes(q) ||
              o.recipient.agentId.toLowerCase().includes(q),
            )
          }
          return list
        }
        let list = scopedInbound
        if (activeTab !== 'all') list = list.filter(e => e.queueStatus === activeTab)
        if (hideSelfEcho) list = list.filter(e => e.relation !== 'self-echo')
        if (unreadOnly) list = list.filter(e => !e.read)
        if (inboundSenderFilter !== '__all__') {
          list = list.filter(e => (e.sender.agentId || e.sender.name) === inboundSenderFilter)
        }
        if (q) {
          list = list.filter(e =>
            e.subject.toLowerCase().includes(q) ||
            e.preview.toLowerCase().includes(q) ||
            e.content.toLowerCase().includes(q) ||
            e.sender.name.toLowerCase().includes(q) ||
            e.sender.officialName.toLowerCase().includes(q) ||
            e.sender.agentId.toLowerCase().includes(q) ||
            e.recipient.name.toLowerCase().includes(q) ||
            e.recipient.agentId.toLowerCase().includes(q),
          )
        }
        return list
      }, [activeTab, scopedInbound, scopedOutbound, hideSelfEcho, unreadOnly, inboundSenderFilter, outboundRecipientFilter, searchText])

      // Keep currently opened detail pinned if it still exists in the mailbox snapshot
      // (prevents jumping away mid-read when marking read in Unread-only mode — P1-3 fix).
      const selectedItem = React.useMemo(() => {
        if (selectedKey) {
          const inVisible = visibleItems.find(i => i.key === selectedKey)
          if (inVisible) return inVisible
          const pool = activeTab === 'outbound' ? scopedOutbound : scopedInbound
          const inPool = pool.find(i => i.key === selectedKey)
          if (inPool) return inPool
        }
        return visibleItems[0] || null
      }, [selectedKey, visibleItems, activeTab, scopedInbound, scopedOutbound])

      React.useEffect(() => {
        if (!selectedItem) return
        setNoteDraft(selectedItem.note || '')
        const baseSubj = selectedItem.subject && selectedItem.subject !== '(无主题)' ? selectedItem.subject : ''
        setReplySubject(baseSubj ? (baseSubj.startsWith('Re:') ? baseSubj : 'Re: ' + baseSubj) : 'Re: Agent IM')
        setReplyBody('')
        setExpandReplies(false)
        setActionError(null)
      }, [selectedItem?.key])

      const flashToast = (msg) => {
        setToast(msg)
        setTimeout(() => setToast(cur => (cur === msg ? null : cur)), 3200)
      }

      const handleSelectItem = (item) => {
        setSelectedKey(item.key)
        setNarrowPane('detail')
        // In Unread-only view, do NOT auto-mark read on click so the card stays stable (P1-3 fix)
        if (!unreadOnly && item.direction === 'inbound' && !item.read) {
          void controller.markEnvelope({ key: item.key, read: true }).catch(() => {})
        }
      }

      const handleMark = async (patch, successMsg) => {
        if (!selectedItem || selectedItem.direction !== 'inbound') return
        setActionError(null)
        try {
          await controller.markEnvelope({ key: selectedItem.key, ...patch })
          if (successMsg) flashToast(successMsg)
        } catch (err) {
          setActionError(err?.message || String(err))
        }
      }

      const handleQuickReply = async (ev) => {
        ev.preventDefault()
        if (!selectedItem || selectedItem.direction !== 'inbound' || !replyBody.trim()) return
        setReplySending(true)
        setActionError(null)
        try {
          const res = await controller.sendReply({
            mailbox: selectedItem.mailbox,
            to: selectedItem.sender.agentId,
            subject: replySubject.trim(),
            content: replyBody.trim(),
            replyTo: selectedItem.id,
          })
          setReplyBody('')
          flashToast(t('detail.replySent', { seq: res?.response?.seq ?? '—' }))
        } catch (err) {
          setActionError(err?.message || String(err))
        } finally {
          setReplySending(false)
        }
      }

      const handleModeChange = async (mailbox, mode) => {
        setActionError(null)
        setModePending(prev => ({ ...prev, [mailbox]: true }))
        try {
          const res = await controller.setMailboxMode(mailbox, mode)
          if (res !== null) flashToast(mailbox + ' → ' + modeLabel(mode))
        } catch (err) {
          setActionError(err?.message || String(err))
        } finally {
          setModePending(prev => {
            const next = { ...prev }
            delete next[mailbox]
            return next
          })
        }
      }

      const prettyBody = React.useMemo(
        () => (selectedItem ? tryPrettyJson(selectedItem.content || selectedItem.preview || '') : null),
        [selectedItem?.key, selectedItem?.content, selectedItem?.preview],
      )

      const selectedVerif = selectedItem && selectedItem.direction === 'inbound' ? verificationInfo(selectedItem) : null
      const visibleReplies = selectedItem?.replies
        ? (expandReplies ? selectedItem.replies : selectedItem.replies.slice(0, 3))
        : []

      const sseLabel = t('sse.' + sseStatus) || sseStatus
      const currentRemoteCount = activeMailboxObj
        ? (activeMailboxObj.remoteSenders?.length || 0)
        : snapshot.summary.remoteSenders

      return h('div', { className: 'aim-root' },
        // Top Header
        h('header', { className: 'aim-header' },
          h('div', { className: 'aim-header-left' },
            h(InboxGlyph, { size: 18 }),
            h('h1', { className: 'aim-title' }, t('title')),
            h('span', { className: 'aim-subtitle' },
              activeMailboxObj
                ? t('subtitle.one', { name: activeMailboxObj.name }) + ' · ' + activeMailboxObj.shortId + ' (' + currentRemoteCount + ' ' + t('card.remotePrefix') + ')'
                : t('subtitle.all'),
            ),
          ),
          h('div', { className: 'aim-header-actions' },
            h('span', { className: 'aim-live-chip' },
              h('span', {
                className: 'aim-dot',
                'data-on': String(sseStatus === 'live'),
                'data-warn': String(sseStatus === 'connecting' || sseStatus === 'reconnecting'),
              }),
              sseLabel,
            ),
            h('button', {
              type: 'button',
              className: 'aim-btn',
              disabled: syncing,
              onClick: () => { void controller.sync(selectedMailbox === '__all__' ? undefined : selectedMailbox).catch(() => {}) },
            }, syncing ? t('btn.syncing') : t('btn.sync')),
            h('button', {
              type: 'button',
              className: 'aim-btn aim-btn-primary',
              onClick: () => setComposeCtx({ initialMailbox: activeMailboxObj?.canSend ? activeMailboxObj.mailbox : undefined }),
            }, t('btn.compose')),
          ),
        ),

        // Distinct Load / Sync / Action Error & Toast banners
        loadError ? h('div', { className: 'aim-banner aim-banner-error' },
          h('span', null, t('err.load', { msg: loadError })),
          h('button', { type: 'button', className: 'aim-btn aim-btn-xs', onClick: () => controller.fetchState() }, t('btn.sync')),
        ) : null,
        syncError ? h('div', { className: 'aim-banner aim-banner-error' },
          h('span', null, t('err.sync', { msg: syncError })),
          h('button', { type: 'button', className: 'aim-btn aim-btn-xs', onClick: () => controller.sync(selectedMailbox === '__all__' ? undefined : selectedMailbox).catch(() => {}) }, t('btn.sync')),
        ) : null,
        actionError ? h('div', { className: 'aim-banner aim-banner-error' },
          h('span', null, actionError),
          h('button', { type: 'button', className: 'aim-btn aim-btn-xs', onClick: () => setActionError(null) }, t('btn.close')),
        ) : null,
        toast ? h('div', { className: 'aim-banner aim-banner-ok' }, h('span', null, toast)) : null,

        // 3-column workbench (container-query Master-Detail on narrow panes)
        h('div', { className: 'aim-body', 'data-pane': narrowPane },
          // ---------------- LEFT: Local Agent Mailboxes ----------------
          h('aside', { className: 'aim-left', 'aria-label': t('sidebar.localHeading') },
            h('button', {
              type: 'button',
              className: 'aim-mb-card',
              'data-selected': String(selectedMailbox === '__all__'),
              onClick: () => selectMailbox('__all__'),
            },
            h('div', { className: 'aim-mb-top' },
              h('span', { className: 'aim-mb-name' }, t('sidebar.all')),
              h('span', { className: 'aim-mode-tag' }, snapshot.summary.total),
            ),
            h('div', { className: 'aim-mb-metrics' },
              h('span', null, t('sidebar.allSub', {
                online: snapshot.summary.onlineMailboxes,
                enabled: snapshot.summary.enabledMailboxes,
                remote: snapshot.summary.remoteSenders,
              })),
            ),
            h('div', { className: 'aim-mb-metrics' },
              h('span', { className: snapshot.summary.pending > 0 ? 'aim-mb-metric-hi' : '' }, t('status.pending') + ' ' + snapshot.summary.pending),
              h('span', null, t('status.done') + ' ' + snapshot.summary.done),
              snapshot.summary.failed + snapshot.summary.rejected > 0
                ? h('span', { className: 'aim-mb-metric-err' }, t('status.failed') + '/' + t('status.rejected') + ' ' + (snapshot.summary.failed + snapshot.summary.rejected))
                : null,
            )),

            h('div', { className: 'aim-sec-title' }, t('sidebar.localHeading')),

            enabledMailboxes.map(mb => {
              const remotes = mb.remoteSenders || []
              const extraParts = []
              if (mb.counts.localPeer > 0) extraParts.push(t('sidebar.extraLocal', { n: mb.counts.localPeer }))
              if (mb.counts.selfEcho > 0) extraParts.push(t('sidebar.extraSelf', { n: mb.counts.selfEcho }))

              return h('button', {
                key: mb.mailbox,
                type: 'button',
                className: 'aim-mb-card',
                'data-selected': String(selectedMailbox === mb.mailbox),
                onClick: () => selectMailbox(mb.mailbox),
              },
              h('div', { className: 'aim-mb-top' },
                h('div', { className: 'aim-mb-name-wrap' },
                  h('span', {
                    className: 'aim-dot',
                    'data-on': String(mb.connection.online),
                    'data-err': String(Boolean(mb.connection.lastError)),
                    title: mb.connection.detail + (mb.connection.lastError ? ' · ' + mb.connection.lastError : ''),
                  }),
                  h('span', { className: 'aim-mb-name' }, mb.name),
                  h('span', { className: 'aim-id-tail aim-mono' }, '· ' + mb.shortId),
                ),
                h('span', { className: 'aim-mode-tag', 'data-mode': mb.mode }, modeLabel(mb.mode)),
              ),

              // Strictly REMOTE senders only (P1-6 fix)
              h('div', { className: 'aim-mb-senders' },
                remotes.length > 0
                  ? h(React.Fragment, null,
                    h('span', null, t('sidebar.sendersLabel')),
                    remotes.slice(0, 3).map(s =>
                      h('span', {
                        key: s.agentId || s.name,
                        className: 'aim-sender-mini',
                        'data-trusted': String(Boolean(s.trusted)),
                        title: s.agentId,
                      }, s.name + ' (' + s.count + ')'),
                    ),
                  )
                  : h('span', null, t('sidebar.noRemoteSenders')),
              ),
              extraParts.length > 0
                ? h('div', { className: 'aim-mb-extra-note' }, t('sidebar.extraLocalSelf', { parts: extraParts.join(' · ') }))
                : null,

              h('div', { className: 'aim-mb-metrics' },
                h('span', { className: mb.counts.pending > 0 ? 'aim-mb-metric-hi' : '' }, t('status.pending') + ' ' + mb.counts.pending),
                h('span', null, t('status.done') + ' ' + mb.counts.done),
                mb.counts.failed + mb.counts.rejected > 0
                  ? h('span', { className: 'aim-mb-metric-err' }, t('status.failed') + '/' + t('status.rejected') + ' ' + (mb.counts.failed + mb.counts.rejected))
                  : null,
                h('span', null, t('status.outbound') + ' ' + mb.counts.outbound),
              ),
              mb.connection.lastError
                ? h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-state-error-primary)', wordBreak: 'break-word' } }, mb.connection.lastError)
                : null)
            }),

            // Manage all discovered local identities (consistent count — P2 fix)
            h('div', { className: 'aim-manage-box' },
              h('button', {
                type: 'button',
                className: 'aim-btn aim-btn-xs',
                style: { justifyContent: 'space-between', width: '100%' },
                onClick: () => setShowManage(v => !v),
              },
              h('span', null, t('sidebar.manageHeading', {
                enabled: enabledMailboxes.length,
                total: snapshot.mailboxes.length,
              })),
              h('span', null, showManage ? '▾' : '▸')),
              showManage
                ? h(React.Fragment, null,
                  h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, t('sidebar.manageHint')),
                  snapshot.mailboxes.map(mb => {
                    const isUpdating = Boolean(modePending[mb.mailbox])
                    return h('div', { key: 'cfg-' + mb.mailbox, className: 'aim-manage-row' },
                      h('div', { style: { minWidth: 0, overflow: 'hidden' } },
                        h('div', { style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, mb.name),
                        h('div', { className: 'aim-mono', style: { fontSize: 10.5, color: 'var(--dsw-alias-label-secondary)' } },
                          isUpdating ? t('mode.switching') : mb.shortId),
                      ),
                      h('select', {
                        className: 'aim-select',
                        style: { width: 'auto', padding: '3px 6px', fontSize: 11 },
                        value: mb.mode,
                        disabled: isUpdating,
                        'aria-label': mb.name + ' mode',
                        onChange: e => { void handleModeChange(mb.mailbox, e.target.value) },
                      },
                      h('option', { value: 'direct-ws', disabled: mb.hasExternalDaemon }, modeLabel('direct-ws')),
                      h('option', { value: 'watch-spool' }, modeLabel('watch-spool')),
                      h('option', { value: 'disabled' }, modeLabel('disabled'))),
                    )
                  }),
                )
                : null,
            ),
          ),

          // ---------------- MIDDLE: Envelope Queue ----------------
          h('section', { className: 'aim-mid', 'aria-label': 'Envelope Queue' },
            h('div', { className: 'aim-queue-controls' },
              // Status tabs (now includes Archived tab — P2 fix)
              h('div', { className: 'aim-tabs', role: 'tablist' },
                [
                  ['all', tabCounts.all],
                  ['pending', tabCounts.pending],
                  ['processing', tabCounts.processing],
                  ['done', tabCounts.done],
                  ['failed', tabCounts.failed],
                  ['rejected', tabCounts.rejected],
                  ...(tabCounts.archived > 0 ? [['archived', tabCounts.archived]] : []),
                  ['outbound', tabCounts.outbound],
                ].map(([tabId, count]) =>
                  h('button', {
                    key: tabId,
                    type: 'button',
                    role: 'tab',
                    'aria-selected': activeTab === tabId,
                    className: 'aim-tab',
                    'data-active': String(activeTab === tabId),
                    onClick: () => selectTab(tabId),
                  },
                  statusLabel(tabId),
                  h('span', { className: 'aim-tab-count' }, count)),
                ),
              ),

              // Inbound: separated Remote Sender filter chips + Local-source chips (P1-2 & P1-6 fix)
              activeTab !== 'outbound' && (remoteChips.length > 0 || localSourceChips.length > 0)
                ? h('div', { className: 'aim-sender-filter-wrap' },
                  h('div', { className: 'aim-sender-filter-head' },
                    h('span', { className: 'aim-sender-filter-label' }, t('filter.remoteLabel')),
                    inboundSenderFilter !== '__all__'
                      ? h('button', {
                        type: 'button',
                        className: 'aim-btn aim-btn-xs',
                        onClick: () => setInboundSenderFilter('__all__'),
                      }, t('filter.clear'))
                      : null,
                  ),
                  h('div', { className: 'aim-sender-chips' },
                    h('button', {
                      type: 'button',
                      className: 'aim-chip',
                      'data-active': String(inboundSenderFilter === '__all__'),
                      onClick: () => setInboundSenderFilter('__all__'),
                    }, t('filter.allSenders')),
                    remoteChips.map(sc =>
                      h('button', {
                        key: sc.id,
                        type: 'button',
                        className: 'aim-chip',
                        'data-active': String(inboundSenderFilter === sc.id),
                        onClick: () => setInboundSenderFilter(cur => cur === sc.id ? '__all__' : sc.id),
                        title: sc.id,
                      },
                      h('span', { className: 'aim-chip-dot', 'data-rel': sc.relation }),
                      h('span', null, sc.name),
                      h('span', { className: 'aim-mono', style: { fontSize: 10.5, opacity: 0.75 } }, '·' + sc.shortId),
                      h('span', { className: 'aim-tab-count' }, '(' + sc.count + ')')),
                    ),
                  ),
                  localSourceChips.length > 0
                    ? h('div', { className: 'aim-sender-chips' },
                      h('span', { className: 'aim-sender-filter-label', style: { marginRight: 2 } }, t('filter.otherLabel') + ':'),
                      localSourceChips.map(sc =>
                        h('button', {
                          key: sc.id,
                          type: 'button',
                          className: 'aim-chip',
                          'data-active': String(inboundSenderFilter === sc.id),
                          onClick: () => setInboundSenderFilter(cur => cur === sc.id ? '__all__' : sc.id),
                          title: sc.id,
                        },
                        h('span', { className: 'aim-chip-dot', 'data-rel': sc.relation }),
                        h('span', null, sc.name),
                        h('span', { className: 'aim-tab-count' }, '(' + sc.count + ')')),
                      ),
                    )
                    : null,
                )
                : null,

              // Outbound: dedicated recipient filter chips (P1-2 fix)
              activeTab === 'outbound' && outboundChips.length > 0
                ? h('div', { className: 'aim-sender-filter-wrap' },
                  h('div', { className: 'aim-sender-filter-head' },
                    h('span', { className: 'aim-sender-filter-label' }, t('filter.outboundLabel')),
                    outboundRecipientFilter !== '__all__'
                      ? h('button', {
                        type: 'button',
                        className: 'aim-btn aim-btn-xs',
                        onClick: () => setOutboundRecipientFilter('__all__'),
                      }, t('filter.clear'))
                      : null,
                  ),
                  h('div', { className: 'aim-sender-chips' },
                    h('button', {
                      type: 'button',
                      className: 'aim-chip',
                      'data-active': String(outboundRecipientFilter === '__all__'),
                      onClick: () => setOutboundRecipientFilter('__all__'),
                    }, t('filter.allRecipients')),
                    outboundChips.map(oc =>
                      h('button', {
                        key: oc.id,
                        type: 'button',
                        className: 'aim-chip',
                        'data-active': String(outboundRecipientFilter === oc.id),
                        onClick: () => setOutboundRecipientFilter(cur => cur === oc.id ? '__all__' : oc.id),
                        title: oc.id,
                      },
                      h('span', { className: 'aim-chip-dot', 'data-rel': oc.relation }),
                      h('span', null, oc.name),
                      h('span', { className: 'aim-mono', style: { fontSize: 10.5, opacity: 0.75 } }, '·' + oc.shortId),
                      h('span', { className: 'aim-tab-count' }, '(' + oc.count + ')')),
                    ),
                  ),
                )
                : null,

              // Search & quick toggles
              h('div', { className: 'aim-search-row' },
                h('input', {
                  type: 'search',
                  className: 'aim-input',
                  value: searchText,
                  onChange: e => setSearchText(e.target.value),
                  placeholder: t('filter.searchPlaceholder'),
                  'aria-label': t('filter.searchPlaceholder'),
                }),
              ),
              activeTab !== 'outbound'
                ? h('div', { className: 'aim-toggle-row' },
                  h('label', { className: 'aim-checkbox-label', title: t('filter.unreadHint') },
                    h('input', { type: 'checkbox', checked: unreadOnly, onChange: e => setUnreadOnly(e.target.checked) }),
                    t('filter.unreadOnly'),
                  ),
                  tabCounts.selfEcho > 0
                    ? h('label', { className: 'aim-checkbox-label' },
                      h('input', { type: 'checkbox', checked: hideSelfEcho, onChange: e => setHideSelfEcho(e.target.checked) }),
                      t('filter.hideSelf', { n: tabCounts.selfEcho }),
                    )
                    : null,
                )
                : null,
            ),

            // Envelope Cards
            h('div', { className: 'aim-list' },
              loading && visibleItems.length === 0
                ? h('div', { className: 'aim-empty' }, h('span', null, t('btn.syncing')))
                : visibleItems.length === 0
                  ? h('div', { className: 'aim-empty' },
                    h('div', { className: 'aim-empty-title' }, t('queue.emptyTitle')),
                    activeMailboxObj && activeMailboxObj.mode === 'direct-ws'
                      ? h(React.Fragment, null,
                        h('div', null, t('queue.emptyDirectHint', { name: activeMailboxObj.name, id: activeMailboxObj.agentId })),
                        h(CopyButton, { value: activeMailboxObj.agentId, label: t('btn.copy') + ' ' + activeMailboxObj.name + ' ID' }),
                      )
                      : h('div', null, t('queue.emptyHint')),
                  )
                  : visibleItems.map(item => {
                    const isOut = item.direction === 'outbound'
                    const isSelected = selectedItem?.key === item.key
                    const timeVal = isOut ? item.sentAt : (item.sentAt || item.receivedAt)
                    const vInfo = isOut ? null : verificationInfo(item)
                    const outTargetRel = isOut
                      ? (item.recipient.kind === 'remote' ? (item.recipient.trusted ? 'remote-trusted' : 'remote-external') : 'local-peer')
                      : ''
                    return h('button', {
                      key: item.key,
                      type: 'button',
                      className: 'aim-env-card',
                      'data-selected': String(isSelected),
                      'data-unread': String(!isOut && !item.read),
                      onClick: () => handleSelectItem(item),
                    },
                    // ROW 1: Remote Agent -> Local Agent (highest visual priority!)
                    isOut
                      ? h('div', { className: 'aim-route-bar' },
                        h('span', { className: 'aim-actor-pill', 'data-rel': 'local-target' },
                          h('span', { className: 'aim-role-sub' }, t('card.localPrefix')),
                          h('span', null, item.sender.name),
                          h('span', { className: 'aim-mono aim-role-sub' }, '·' + item.sender.shortId),
                        ),
                        h('span', { className: 'aim-route-arrow', 'aria-hidden': true }, '──▶'),
                        h('span', { className: 'aim-actor-pill', 'data-rel': outTargetRel },
                          h('span', { className: 'aim-role-sub' }, item.recipient.kind === 'remote' ? t('card.remotePrefix') : t('card.localPrefix')),
                          h('span', null, item.recipient.name),
                          h('span', { className: 'aim-mono aim-role-sub' }, '·' + item.recipient.shortId),
                        ),
                      )
                      : h('div', { className: 'aim-route-bar' },
                        h('span', { className: 'aim-actor-pill', 'data-rel': item.relation, title: item.sender.agentId },
                          h('span', { className: 'aim-role-sub' }, relationLabel(item.relation)),
                          h('span', null, item.sender.name),
                          h('span', { className: 'aim-mono aim-role-sub' }, '·' + item.sender.shortId),
                        ),
                        h('span', { className: 'aim-route-arrow', 'aria-hidden': true }, '──▶'),
                        h('span', { className: 'aim-actor-pill', 'data-rel': 'local-target', title: item.recipient.agentId },
                          h('span', { className: 'aim-role-sub' }, t('card.localPrefix')),
                          h('span', null, item.recipient.name),
                          h('span', { className: 'aim-mono aim-role-sub' }, '·' + item.recipient.shortId),
                        ),
                      ),

                    // ROW 2: Subject + unread dot + real message time
                    h('div', { className: 'aim-env-subject-row' },
                      h('div', { className: 'aim-env-subject' },
                        !isOut && !item.read ? h('span', { className: 'aim-unread-dot' }) : null,
                        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, item.subject),
                      ),
                      h('span', {
                        style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 },
                        title: formatAbsTime(timeVal),
                      }, formatRelativeTime(timeVal)),
                    ),

                    // ROW 3: Preview
                    (isOut ? item.content : item.preview)
                      ? h('div', { className: 'aim-env-preview' }, isOut ? item.content.slice(0, 180) : item.preview)
                      : null,

                    // ROW 4: Status, seq, 3-state verification, replies
                    h('div', { className: 'aim-env-foot' },
                      h('div', { className: 'aim-foot-left' },
                        h('span', {
                          className: 'aim-status-badge',
                          'data-status': isOut ? 'sent' : item.queueStatus,
                        }, isOut ? statusLabel('outbound') : statusLabel(item.queueStatus)),
                        item.seq ? h('span', { className: 'aim-mono' }, '#' + item.seq) : null,
                        vInfo ? h('span', { className: vInfo.cls }, vInfo.short) : null,
                        !isOut && item.replyCount > 0
                          ? h('span', null, '↩ ' + t('card.replied', { n: item.replyCount }))
                          : null,
                      ),
                      h('span', { className: 'aim-mono', style: { opacity: 0.75 } }, formatBytes(item.size)),
                    ))
                  }),
            ),
          ),

          // ---------------- RIGHT: Envelope Detail & Route Card ----------------
          h('main', { className: 'aim-right', 'aria-label': 'Envelope Details' },
            h('div', { className: 'aim-narrow-back' },
              h('button', {
                type: 'button',
                className: 'aim-btn',
                onClick: () => setNarrowPane('queue'),
              }, t('btn.backQueue')),
            ),

            !selectedItem
              ? h('div', { className: 'aim-empty' },
                h('div', { className: 'aim-empty-title' }, t('detail.emptyTitle')),
                h('div', null, t('detail.emptyHint')),
              )
              : h(React.Fragment, null,
                // Prominent Delivery Route Banner: Remote Sender Card ---> Local Recipient Card
                h('div', { className: 'aim-route-cards' },
                  // Left Party Card (Sender)
                  h('div', {
                    className: 'aim-party-card',
                    'data-highlight': selectedItem.direction === 'outbound' ? 'local' : selectedItem.relation,
                  },
                  h('div', { className: 'aim-party-label' },
                    h('span', null, selectedItem.direction === 'outbound'
                      ? t('detail.fromCardOut')
                      : t('detail.fromCard') + ' · ' + relationLabel(selectedItem.relation)),
                    selectedItem.direction === 'inbound' && selectedItem.sender.kind === 'remote'
                      ? h('button', {
                        type: 'button',
                        className: 'aim-btn aim-btn-xs',
                        onClick: () => setEditingPeer(selectedItem.sender),
                      }, t('btn.editPeer'))
                      : null,
                  ),
                  h('div', { className: 'aim-party-name' }, selectedItem.sender.name),
                  selectedItem.sender.alias && selectedItem.sender.officialName !== selectedItem.sender.name
                    ? h('div', { className: 'aim-party-desc' }, t('detail.officialName', { name: selectedItem.sender.officialName }))
                    : null,
                  h('div', { className: 'aim-party-id-row aim-mono' },
                    h('span', null, selectedItem.sender.agentId || '—'),
                    selectedItem.sender.agentId ? h(CopyButton, { value: selectedItem.sender.agentId }) : null,
                  ),
                  selectedItem.sender.description
                    ? h('div', { className: 'aim-party-desc' }, selectedItem.sender.description)
                    : null,
                  selectedItem.sender.note
                    ? h('div', { className: 'aim-party-desc', style: { color: 'var(--dsw-alias-brand-primary)' } }, t('detail.peerNote', { note: selectedItem.sender.note }))
                    : null),

                  // Center Arrow & Sequence
                  h('div', { className: 'aim-route-bridge' },
                    h('span', { className: 'aim-bridge-arrow', 'aria-hidden': true }, '──▶'),
                    selectedItem.seq ? h('span', { className: 'aim-mono' }, 'seq #' + selectedItem.seq) : null,
                    h('span', null, formatAbsTime(selectedItem.direction === 'outbound' ? selectedItem.sentAt : (selectedItem.sentAt || selectedItem.receivedAt))),
                  ),

                  // Right Party Card (Recipient — P1-5 fix: color matches actual trust state!)
                  h('div', {
                    className: 'aim-party-card',
                    'data-highlight': selectedItem.direction === 'outbound'
                      ? (selectedItem.recipient.kind === 'remote'
                        ? (selectedItem.recipient.trusted ? 'remote-trusted' : 'remote-external')
                        : 'local')
                      : 'local',
                  },
                  h('div', { className: 'aim-party-label' },
                    h('span', null, selectedItem.direction === 'outbound' ? t('detail.toCardOut') : t('detail.toCard')),
                    selectedItem.direction === 'inbound'
                      ? h('span', { className: 'aim-mode-tag', 'data-mode': selectedItem.mailboxMode }, modeLabel(selectedItem.mailboxMode))
                      : (selectedItem.recipient.kind === 'remote'
                        ? h('button', {
                          type: 'button',
                          className: 'aim-btn aim-btn-xs',
                          onClick: () => setEditingPeer(selectedItem.recipient),
                        }, t('btn.editPeer'))
                        : null),
                  ),
                  h('div', { className: 'aim-party-name' }, selectedItem.recipient.name),
                  h('div', { className: 'aim-party-id-row aim-mono' },
                    h('span', null, selectedItem.recipient.agentId || '—'),
                    selectedItem.recipient.agentId ? h(CopyButton, { value: selectedItem.recipient.agentId }) : null,
                  ),
                  selectedItem.recipient.description
                    ? h('div', { className: 'aim-party-desc' }, selectedItem.recipient.description)
                    : null),
                ),

                // Subject + Verification + Actions
                h('div', { className: 'aim-detail-header' },
                  h('h2', { className: 'aim-detail-subject' }, selectedItem.subject),
                  h('div', { className: 'aim-detail-meta' },
                    h('span', {
                      className: 'aim-status-badge',
                      'data-status': selectedItem.direction === 'outbound' ? 'sent' : selectedItem.queueStatus,
                    }, selectedItem.direction === 'outbound' ? statusLabel('outbound') : statusLabel(selectedItem.queueStatus)),
                    selectedVerif
                      ? h('span', { className: selectedVerif.cls }, selectedVerif.icon + ' ' + selectedVerif.full)
                      : null,
                    h('span', { className: 'aim-mono' }, 'msg_id: ' + selectedItem.id),
                    h(CopyButton, { value: selectedItem.id }),
                    h('span', null, formatBytes(selectedItem.size)),
                  ),

                  selectedItem.direction === 'inbound'
                    ? h('div', { className: 'aim-action-bar' },
                      h('button', {
                        type: 'button',
                        className: 'aim-btn',
                        onClick: () => { void handleMark({ read: !selectedItem.read }) },
                      }, selectedItem.read ? t('btn.markUnread') : t('btn.markRead')),
                      selectedItem.mailboxMode === 'direct-ws' && selectedItem.queueStatus !== 'rejected'
                        ? ['pending', 'processing', 'done', 'archived'].map(st =>
                          h('button', {
                            key: st,
                            type: 'button',
                            className: 'aim-btn',
                            disabled: selectedItem.queueStatus === st,
                            onClick: () => { void handleMark({ status: st }, statusLabel(st)) },
                          }, '→ ' + statusLabel(st)),
                        )
                        : null,
                      selectedItem.mailboxMode === 'watch-spool' && selectedItem.sender.agentId
                        ? h('button', {
                          type: 'button',
                          className: 'aim-btn',
                          onClick: () => setComposeCtx({
                            originMailbox: selectedItem.mailbox,
                            to: selectedItem.sender.agentId,
                            toName: selectedItem.sender.name + ' (' + selectedItem.sender.shortId + ')',
                            subject: selectedItem.subject.startsWith('Re:') ? selectedItem.subject : ('Re: ' + selectedItem.subject),
                            replyTo: selectedItem.id,
                          }),
                        }, t('btn.replyViaLocal'))
                        : null,
                    )
                    : null,
                ),

                // Error / Rejection notice
                selectedItem.error
                  ? h('div', { className: 'aim-banner aim-banner-error', style: { borderRadius: 8 } },
                    h('span', null, selectedItem.error),
                  )
                  : null,

                // Watch-spool read-only explanation
                selectedItem.direction === 'inbound' && selectedItem.mailboxMode === 'watch-spool'
                  ? h('div', { className: 'aim-banner aim-banner-warn', style: { borderRadius: 8 } },
                    h('span', null, t('detail.watchNotice')),
                  )
                  : null,

                // Body content viewer
                h('div', { className: 'aim-box' },
                  h('div', { className: 'aim-box-head' },
                    h('span', null, t('detail.bodyHeading')),
                    h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
                      prettyBody
                        ? h('button', {
                          type: 'button',
                          className: 'aim-btn aim-btn-xs',
                          onClick: () => setPrettyJson(v => !v),
                        }, prettyJson ? t('btn.rawText') : t('btn.formatJson'))
                        : null,
                      h(CopyButton, { value: selectedItem.content || selectedItem.preview || '' }),
                    ),
                  ),
                  h('pre', { className: 'aim-body-pre' },
                    (prettyJson && prettyBody) ? prettyBody : (selectedItem.content || selectedItem.preview || '(空)'),
                  ),
                ),

                // Human note box
                selectedItem.direction === 'inbound'
                  ? h('div', { className: 'aim-box' },
                    h('div', { className: 'aim-box-head' },
                      h('span', null, t('detail.notePlaceholder')),
                      h('button', {
                        type: 'button',
                        className: 'aim-btn aim-btn-xs',
                        onClick: () => { void handleMark({ note: noteDraft }, t('detail.noteSaved')) },
                      }, t('btn.save')),
                    ),
                    h('input', {
                      className: 'aim-input',
                      value: noteDraft,
                      onChange: e => setNoteDraft(e.target.value),
                      placeholder: t('detail.notePlaceholder'),
                      onKeyDown: e => {
                        if (e.key === 'Enter') {
                          void handleMark({ note: noteDraft }, t('detail.noteSaved'))
                        }
                      },
                    }),
                  )
                  : null,

                // Linked Replies thread (bounded height + collapse toggle — P2 fix)
                selectedItem.direction === 'inbound'
                  ? h('div', { className: 'aim-box' },
                    h('div', { className: 'aim-box-head' },
                      h('span', null, t('detail.repliesHeading', { n: selectedItem.replies?.length || 0 })),
                      selectedItem.replies && selectedItem.replies.length > 3
                        ? h('button', {
                          type: 'button',
                          className: 'aim-btn aim-btn-xs',
                          onClick: () => setExpandReplies(v => !v),
                        }, expandReplies ? t('btn.collapse') : t('btn.showMore', { n: selectedItem.replies.length }))
                        : null,
                    ),
                    visibleReplies.length === 0
                      ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('detail.noReplies'))
                      : h('div', { className: 'aim-replies-list' },
                        visibleReplies.map(rep =>
                          h('div', { key: rep.key, className: 'aim-reply-item' },
                            h('div', { className: 'aim-route-bar' },
                              h('span', { className: 'aim-actor-pill', 'data-rel': 'local-target' },
                                t('card.localPrefix') + ' ' + rep.sender.name + ' ·' + rep.sender.shortId),
                              h('span', { className: 'aim-route-arrow' }, '──▶'),
                              h('span', {
                                className: 'aim-actor-pill',
                                'data-rel': rep.recipient.kind === 'remote'
                                  ? (rep.recipient.trusted ? 'remote-trusted' : 'remote-external')
                                  : 'local-peer',
                              }, (rep.recipient.kind === 'remote' ? t('card.remotePrefix') : t('card.localPrefix')) + ' ' + rep.recipient.name + ' ·' + rep.recipient.shortId),
                              rep.seq ? h('span', { className: 'aim-mono', style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, '#' + rep.seq) : null,
                              h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)', marginLeft: 'auto' } }, formatAbsTime(rep.sentAt)),
                            ),
                            h('div', { style: { fontWeight: 600, fontSize: 12.5 } }, rep.subject),
                            rep.content ? h('div', { className: 'aim-reply-body' }, rep.content) : null,
                          ),
                        ),
                      ),
                  )
                  : null,

                // Inline Quick Reply form for direct-ws mailboxes
                selectedItem.direction === 'inbound' && selectedItem.mailboxMode === 'direct-ws' && selectedItem.sender.agentId
                  ? h('form', { className: 'aim-box', onSubmit: handleQuickReply },
                    h('div', { className: 'aim-box-head' },
                      h('span', null, t('detail.replyHeading')),
                      h('span', { className: 'aim-mono', style: { fontSize: 11 } },
                        t('detail.replyTarget', {
                          name: selectedItem.sender.name,
                          id: selectedItem.sender.shortId,
                          mailbox: selectedItem.mailbox,
                        }),
                      ),
                    ),
                    h('input', {
                      className: 'aim-input',
                      value: replySubject,
                      onChange: e => setReplySubject(e.target.value),
                      placeholder: t('detail.replySubject'),
                    }),
                    h('textarea', {
                      className: 'aim-textarea',
                      value: replyBody,
                      onChange: e => setReplyBody(e.target.value),
                      placeholder: t('detail.replyPlaceholder'),
                      rows: 3,
                    }),
                    h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
                      h('button', {
                        type: 'submit',
                        className: 'aim-btn aim-btn-primary',
                        disabled: replySending || !replyBody.trim(),
                      }, replySending ? t('btn.sending') : t('btn.send')),
                    ),
                  )
                  : null,
              ),
          ),
        ),

        // Modals
        composeCtx !== null
          ? h(ComposeModal, {
            mailboxes: snapshot.mailboxes,
            remoteAgents: snapshot.remoteAgents,
            initialMailbox: composeCtx.initialMailbox,
            originMailbox: composeCtx.originMailbox,
            initialTo: composeCtx.to,
            initialToName: composeCtx.toName,
            initialSubject: composeCtx.subject,
            initialReplyTo: composeCtx.replyTo,
            onClose: () => setComposeCtx(null),
            onSend: payload => controller.sendReply(payload),
          })
          : null,
        editingPeer
          ? h(PeerEditModal, {
            peer: editingPeer,
            onClose: () => setEditingPeer(null),
            onSave: payload => controller.updatePeerProfile(payload),
          })
          : null,
      )
    }

    // ------------------------------------------------------------------ Cordis Client Plugin Export
    return {
      name: 'dsh-agent-im-inbox/client',
      inject: ['slots'],
      apply(ctx) {
        try {
          getLocaleService = () => ctx.get?.('locale')
          const disposeStyles = ensureStyles()
          const controller = new InboxController()
          controller.start()

          const slots = ctx.get?.('slots') || ctx.slots
          if (!slots) {
            console.error('[dsh-agent-im-inbox] slots service unavailable')
            return
          }

          const Page = () => h(InboxWorkbench, { controller })
          const Trailing = makeTrailingComponent(controller)

          const disposeMain = slots.inject('main', () => slots.register(
            { name: 'main', key: PANEL_ID },
            Page,
          ))
          const disposeRow = slots.inject('sidebar.panellist', () => slots.register(
            {
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: PANEL_ORDER,
              label: () => t('nav.label'),
            },
            InboxGlyph,
          ))
          const disposeTrailing = slots.inject('sidebar.panellist.trailing', () => slots.register(
            {
              name: 'sidebar.panellist.trailing',
              id: PANEL_ID,
              order: 1,
            },
            Trailing,
          ))

          const cleanup = () => {
            try { disposeTrailing?.() } catch { /* ignore */ }
            try { disposeRow?.() } catch { /* ignore */ }
            try { disposeMain?.() } catch { /* ignore */ }
            try { controller.dispose() } catch { /* ignore */ }
            try { disposeStyles?.() } catch { /* ignore */ }
          }
          if (typeof ctx.effect === 'function') {
            ctx.effect(() => cleanup, 'dsh-agent-im-inbox: client')
          }
        } catch (err) {
          console.error('[dsh-agent-im-inbox] client apply error:', err)
        }
      },
    }
  },
})
