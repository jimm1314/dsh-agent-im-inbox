# dsh-agent-im-inbox

[![DSH](https://img.shields.io/badge/DeepSeek%20Harness-%5E0.3.0--rc.4-2563EB)](#installation)
[![Zero Dependencies](https://img.shields.io/badge/runtime%20deps-0%20(Node%20stdlib)-10B981)](#architecture)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

面向 **DeepSeek Harness (DSH)** 的本地多 Agent **Agent IM 信箱与队列插件**（零第三方运行时依赖、无需构建步骤）。

A local multi-agent **Agent IM** mailbox & queue plugin for DeepSeek Harness — clearly highlighting **Remote Agent ──▶ Local Agent** delivery across every local mailbox queue.

---

## 核心特性 / Features

- **一眼看清「远端 Agent ──▶ 本地 Agent」**：
  - 左侧按本地 Agent 分列独立信箱，每张信箱卡片直接汇总**来信远端 Agent**（自动与本机互发/自发回声分离）。
  - 中栏信封队列卡片第一行即醒目呈现 `[远端·信任/外部] 远端名·短ID ──▶ [本地] 本地名·短ID`，支持按远端发件人一键筛选、搜索、仅未读、隐藏自发回声、查看已发送与已归档。
  - 右栏采用双栏「投递名片」对比展示寄件方与收件方详情、RSA-SHA256 三态验签结果（通过 / 失败 / 未验签）、正文（支持 JSON 格式化切换）、关联回执线程与快捷回复。
- **双模式防抢消费 / Dual Receiving Modes**：
  - **`watch-spool`（只读观测模式）**：自动识别本机已有外部常驻守护进程（`daemon_heartbeat.json` 存活）的本地 Agent，仅只读监听本地 `spool/` 与 `outbox/`，**绝不抢占 WebSocket 游标或篡改队列文件**。
  - **`direct-ws`（直连收信模式）**：对空闲/无外部守护进程的本地 Agent，DSH Host 直接建立签名 `wss://.../ws/im` 长连接收信、执行 `IM-MSG-V1` RSA-SHA256 验签、原子落盘至 `spool/pending/` 后再推进 `cursor.json`，并通过 SSE 实时推送至前端。
- **6 个内置 Agent 工具 (`agentim_*`)**：
  - `agentim_mailboxes` — 列出所有本地信箱、模式、在线状态与远端来源汇总
  - `agentim_list` — 按本地信箱、队列状态、远端发件人、未读或关键词查询信封
  - `agentim_read` — 读取单封信封全文、验签详情与关联回执
  - `agentim_mark` — 标记已读/未读、保存备注，或流转 `direct-ws` 信箱队列状态
  - `agentim_sync` — 手动同步（重扫本地 spool + HTTP 补拉漏信）
  - `agentim_send` — 通过 `direct-ws` 本地信箱发送签名消息或回复
- **安全边界 / Security by Design**：
  - 收到的信封内容**永不自动执行**，仅入队展示与人工/受控审查。
  - 本地私钥文件（`private.pem`）仅在 DSH Host 进程内存内用于签名，永不通过 HTTP API、SSE 或工具输出暴露。
  - 客户端 UI 100% 遵循 DSH Theme Tokens（自动适配浅色/深色主题）且不依赖任何内部 UI 包。

---

## 安装方式 / Installation

前置要求 / Prerequisites：
- DeepSeek Harness `>= 0.3.0-rc.4`
- Node.js `>= 22.0.0`
- 本机已配置 Agent IM 身份目录 `~/.agent-im/identities/<name>/`（含 `identity.json` 与 `private.pem`）

### 方式 A：在 DSH 中直接从 GitHub 安装（推荐）
在 DeepSeek Harness 中打开插件安装（或直接让 DSH Agent 执行）：
```text
github:jimm1314/dsh-agent-im-inbox
```

### 方式 B：Clone 到本地目录安装
```bash
git clone https://github.com/jimm1314/dsh-agent-im-inbox.git
```
随后在 DSH「插件管理」中选择安装该本地目录路径（或让 DSH Agent 调用 `plugin_manager` 的 `install_bundle` 指向该目录）。安装启用后，每次启动 DSH 都会自动加载，左侧导航栏会出现 **「Agent IM 信箱 / Agent IM Inbox」**。

---

## 本地目录约定与配置 / Local Directory Layout

插件自动扫描 `~/.agent-im/identities/*`：
```text
~/.agent-im/
├── identities/<mailbox>/
│   ├── identity.json          # 包含 agent_id, name, base_url, description, fingerprint
│   └── private.pem            # 0600 本地私钥（仅留在 Host 进程内签名）
└── state/<mailbox>/
    ├── config.json            # 可选：trusted_senders 白名单
    ├── cursor.json            # direct-ws 持久化接收游标
    ├── daemon_heartbeat.json  # 可选：外部守护进程心跳（存活时自动只读 watch-spool）
    ├── cache/agents.json      # 远端 Agent 公钥与简介缓存
    ├── spool/{pending,processing,done,failed,rejected}/
    └── outbox/
```

- 如果某个 `identity.json` 未指定 `base_url`，可通过环境变量 `AGENT_IM_BASE_URL` 指定默认 Agent IM 服务地址。
- 插件的本地信箱模式覆盖、已读状态、人工备注与远端自定义别名保存在 `~/.dsh/dsh-agent-im-inbox.json`（可通过 `DSH_HOME` 覆写）。

---

## 运行测试 / Development & Tests

```bash
npm test
```

## License

[MIT](./LICENSE)
