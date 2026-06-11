# OpenClaw — WeChat & Feishu Control UI Fork

This repository is a **fork of [OpenClaw](https://github.com/openclaw/openclaw)** focused on **managing Feishu/Lark and WeChat (`openclaw-weixin`) channels from the Control UI**, without relying on the CLI for day‑to‑day channel operations.

Upstream OpenClaw is a personal AI assistant with a Gateway control plane and a web **Control UI**. This fork adds:

- A dedicated **Channels** section in the main navigation
- **Feishu** credential setup (App ID / App Secret), enable/disable, and remove
- **WeChat** QR login, connection resume, enable/disable, and remove
- Gateway RPC extensions (`channels.configure`, scoped `web.login.*`) to support the UI safely

> **Security:** Never commit real tokens, App Secrets, bot tokens, or `~/.openclaw/openclaw.json`. Use environment variables and local config only. See [Configuration](#configuration).

---

## Table of contents

1. [Architecture](#architecture)
2. [Features](#features)
3. [Requirements](#requirements)
4. [Installation](#installation)
5. [Configuration](#configuration)
6. [Running locally](#running-locally)
7. [Using the Control UI](#using-the-control-ui)
8. [WeChat (openclaw-weixin) setup](#wechat-openclaw-weixin-setup)
9. [Feishu / Lark setup](#feishu--lark-setup)
10. [Gateway API changes](#gateway-api-changes)
11. [Source layout (this fork)](#source-layout-this-fork)
12. [Troubleshooting](#troubleshooting)
13. [Tests](#tests)
14. [Upstream & license](#upstream--license)

---

## Architecture

```
┌─────────────────────┐     WebSocket (operator)      ┌──────────────────────┐
│  Control UI (Vite)  │ ◄────────────────────────────► │  OpenClaw Gateway    │
│  ui/ — port 5173    │   channels.*, web.login.*,   │  src/ — port 18789   │
│                     │   config.*, agents.*           │                      │
└─────────────────────┘                                └──────────┬───────────┘
                                                                    │
                         ┌──────────────────────────────────────────┼──────────────────────────┐
                         │                                          │                          │
                         ▼                                          ▼                          ▼
                 ┌───────────────┐                        ┌─────────────────┐        ┌─────────────────┐
                 │ Feishu plugin │                        │ WeChat plugin   │        │ LLM providers   │
                 │ (bundled)     │                        │ (external npm)  │        │ (config-driven) │
                 └───────────────┘                        └─────────────────┘        └─────────────────┘
```

| Layer          | Path                                | Role                                                   |
| -------------- | ----------------------------------- | ------------------------------------------------------ |
| Control UI     | `ui/`                               | Lit + Vite SPA; Channels page, forms, QR display       |
| Gateway        | `src/gateway/`                      | WebSocket RPC, channel lifecycle, web login delegation |
| Channel config | `src/channels/channel-configure.ts` | Validated `openclaw.json` mutations for UI actions     |
| Protocol       | `packages/gateway-protocol/`        | `channels.configure`, `web.login.start/wait` schemas   |
| Feishu         | `extensions/feishu/`                | Bundled Feishu/Lark channel plugin                     |
| WeChat         | `@tencent-weixin/openclaw-weixin`   | External plugin; QR auth via ilink API                 |

Runtime config and secrets live in **`~/.openclaw/openclaw.json`** (not in this repo).

---

## Features

### Channels manager (all configured channels)

- Lists channels found in config + gateway snapshot
- **Enable / Disable** — toggles `channels.<id>.enabled` and `plugins.entries.<id>.enabled`
- **Remove** — deletes channel section; optionally disables plugin entry
- Refresh with optional health **probe**

### Feishu / Lark card

- Status: configured, running, connected, bot name, domain, mode
- **Credentials panel**: App ID + App Secret → `channels.configure` (`setFeishuCredentials` / `clearFeishuCredentials`)
- Grouped config form (websocket vs webhook)
- i18n: English, `zh-CN`, `zh-TW`

### WeChat (`openclaw-weixin`) card

- Status: configured, running, connected, account ID
- **QR login** via `web.login.start` / `web.login.wait` with `channel: "openclaw-weixin"`
- Client-side QR encoding: liteapp URLs are turned into scannable PNG data URLs (`qrcode` npm package)
- **Wait for scan** — completes binding and restarts channel when successful
- **Resume connection** — calls `channels.start` when monitor is stopped (e.g. after abandoned QR flow)
- Enable / disable / remove (same as manager)
- Fallback link to open liteapp URL on phone if QR fails

### Navigation

- **Channels** moved to main sidebar (not buried under Settings)

---

## Requirements

- **Node.js** 22.19+ (24 recommended)
- **pnpm** 11+ (repo default)
- **OpenClaw Gateway** built from this tree (`pnpm build`)
- **WeChat plugin** (external): `@tencent-weixin/openclaw-weixin`
- **Feishu**: bundled with OpenClaw; enable in config/plugins

---

## Installation

```bash
git clone https://github.com/PANLINZHANG/Openclaw_Wechat-Feishu-.git
cd Openclaw_Wechat-Feishu-
pnpm install
pnpm build
```

Install the WeChat plugin (Node 22+):

```bash
node openclaw.mjs plugins install "@tencent-weixin/openclaw-weixin"
```

Or use the official installer (requires Node 22+):

```bash
npx -y @tencent-weixin/openclaw-weixin-cli@latest install
```

Run onboarding if this is a fresh machine:

```bash
pnpm openclaw onboard
```

---

## Configuration

All secrets stay **local**. Example shape (placeholders only):

```json
{
  "gateway": {
    "mode": "local",
    "auth": {
      "mode": "token",
      "token": "<YOUR_GATEWAY_TOKEN>"
    },
    "controlUi": {
      "allowedOrigins": ["http://localhost:5173", "http://127.0.0.1:5173"]
    }
  },
  "channels": {
    "feishu": {
      "enabled": true,
      "appId": "cli_xxxxxxxx",
      "appSecret": "<YOUR_FEISHU_APP_SECRET>",
      "connectionMode": "websocket",
      "domain": "feishu"
    },
    "openclaw-weixin": {
      "enabled": true
    }
  },
  "plugins": {
    "entries": {
      "feishu": { "enabled": true },
      "openclaw-weixin": { "enabled": true }
    }
  },
  "agents": {
    "defaults": {
      "model": { "primary": "<provider>/<model>" }
    }
  }
}
```

| Item                   | Location                          | Notes                                  |
| ---------------------- | --------------------------------- | -------------------------------------- |
| Gateway token          | `~/.openclaw/openclaw.json`       | Required for Control UI WebSocket auth |
| Feishu App ID / Secret | `channels.feishu`                 | Set via UI or CLI; never commit        |
| WeChat bot token       | Plugin state under `~/.openclaw/` | Created by QR login; never commit      |
| `.env`                 | Repo root (gitignored)            | Optional dev overrides                 |

---

## Running locally

**Terminal 1 — Gateway**

```bash
pnpm openclaw gateway --force --verbose
# or: pnpm gateway:watch:raw
```

**Terminal 2 — Control UI (hot reload)**

```bash
pnpm ui:dev
```

| URL                    | Purpose                       |
| ---------------------- | ----------------------------- |
| http://localhost:5173  | Dev Control UI                |
| http://127.0.0.1:18789 | Gateway + built-in Control UI |

**Connect Control UI**

1. Open Settings → Gateway
2. **Gateway URL:** `ws://127.0.0.1:18789`
3. **Token:** value from `gateway.auth.token` in your local config

---

## Using the Control UI

1. Open **Channels** in the sidebar
2. Use **Configured channels** header to enable/disable/remove any channel
3. Scroll to **Feishu** or **WeChat** cards for channel-specific actions
4. Click **Refresh** / probe to update runtime status

---

## WeChat (openclaw-weixin) setup

### First-time login (CLI)

```bash
node openclaw.mjs channels login --channel openclaw-weixin --verbose
```

Scan QR in terminal; credentials are stored under `~/.openclaw/`.

### Login via Control UI

1. Channels → WeChat → **Show QR**
2. Scan with WeChat on your phone (or open the liteapp link below the QR)
3. Click **Wait for scan** until connected
4. If status shows **stopped** without completing scan, click **Resume connection**

### Important behavior

- **Show QR** stops the WeChat monitor temporarily (by design, same as WhatsApp web login)
- If you leave the page without **Wait for scan**, WeChat ClawBot may show _“cannot connect to OpenClaw”_
- Fix: **Resume connection** in UI, or:

```bash
node openclaw.mjs gateway call channels.start \
  --params '{"channel":"openclaw-weixin","accountId":"<your-account-id>"}' --json
```

### Verify status

```bash
node openclaw.mjs channels status --probe
```

Expected when healthy:

```text
openclaw-weixin <account-id>: enabled, configured, running
```

---

## Feishu / Lark setup

### Control UI

1. Channels → Feishu → enter **App ID** and **App Secret**
2. Click **Save credentials**
3. Ensure connection mode is **websocket** (default) unless you use webhook

### CLI (alternative)

```bash
openclaw channels login --channel feishu
```

Create app credentials in [Feishu Open Platform](https://open.feishu.cn/) or Lark equivalent.

---

## Gateway API changes

### `channels.configure` (new)

Scoped: `operator.admin`

| Action                   | Params                                    | Effect                            |
| ------------------------ | ----------------------------------------- | --------------------------------- |
| `setEnabled`             | `channel`, `enabled`                      | Toggle channel + plugin entry     |
| `remove`                 | `channel`, `disablePlugin?`               | Remove channel section            |
| `setFeishuCredentials`   | `channel: "feishu"`, `appId`, `appSecret` | Write Feishu credentials          |
| `clearFeishuCredentials` | `channel: "feishu"`                       | Remove Feishu secrets from config |

Implementation: `src/channels/channel-configure.ts`, handler in `src/gateway/server-methods/channels.ts`.

### `web.login.start` / `web.login.wait` (extended)

Optional param: **`channel`** — selects plugin (avoids conflict when WhatsApp and WeChat both register web login).

WeChat plugin is resolved when `gateway.loginWithQrStart` exists even without `gatewayMethodDescriptors`.

UI passes `accountId` = `sessionKey` from start response on wait.

---

## Source layout (this fork)

### Backend

| File                                               | Purpose                  |
| -------------------------------------------------- | ------------------------ |
| `src/channels/channel-configure.ts`                | Config mutation logic    |
| `src/channels/channel-configure.test.ts`           | Unit tests               |
| `src/gateway/server-methods/channels.ts`           | `channels.configure` RPC |
| `src/gateway/server-methods/web.ts`                | Channel-scoped web login |
| `packages/gateway-protocol/src/schema/channels.ts` | RPC schemas              |

### Control UI

| File                                           | Purpose                        |
| ---------------------------------------------- | ------------------------------ |
| `ui/src/ui/views/channels.manager.ts`          | Configured channels list       |
| `ui/src/ui/views/channels.feishu.ts`           | Feishu card                    |
| `ui/src/ui/views/channels.feishu.setup.ts`     | Feishu credentials form        |
| `ui/src/ui/views/channels.feishu.config.ts`    | Grouped Feishu config          |
| `ui/src/ui/views/channels.weixin.ts`           | WeChat card                    |
| `ui/src/ui/views/channels.weixin.setup.ts`     | QR login + actions             |
| `ui/src/ui/controllers/channels-management.ts` | `channels.configure` client    |
| `ui/src/ui/controllers/channels.ts`            | WhatsApp + WeChat login/resume |
| `ui/src/ui/controllers/weixin-qr.ts`           | Liteapp URL → QR PNG           |
| `ui/src/ui/navigation.ts`                      | Channels in main nav           |
| `ui/src/i18n/locales/*.ts`                     | en / zh-CN / zh-TW strings     |

---

## Troubleshooting

| Symptom                           | Likely cause                           | Fix                                               |
| --------------------------------- | -------------------------------------- | ------------------------------------------------- |
| WeChat ClawBot “cannot connect”   | Channel `stopped` after QR start       | **Resume connection** or `channels.start`         |
| Broken QR image in UI             | Liteapp URL is not an image            | Fixed in this fork (client QR encode); refresh UI |
| `web.login` hits WhatsApp instead | Multiple web-login plugins             | Pass `channel: "openclaw-weixin"` (implemented)   |
| Gateway unreachable               | Process not running                    | `pnpm openclaw gateway --force`                   |
| Feishu probe 400                  | Invalid/expired credentials or billing | Check Feishu app + model provider separately      |
| Node &lt; 22                      | OpenClaw requires 22+                  | `nvm use 22`                                      |

---

## Tests

```bash
# UI + controller tests for channels / WeChat QR
node scripts/run-vitest.mjs ui/src/ui/views/channels.test.ts
node scripts/run-vitest.mjs ui/src/ui/controllers/channels.test.ts
node scripts/run-vitest.mjs ui/src/ui/controllers/weixin-qr.test.ts

# Gateway web login channel selection
node scripts/run-vitest.mjs src/gateway/server-methods/web.start.test.ts

# Channel configure backend
node scripts/run-vitest.mjs src/channels/channel-configure.test.ts
```

---

## Upstream & license

- **Upstream:** https://github.com/openclaw/openclaw
- **Docs:** https://docs.openclaw.ai
- **WeChat plugin:** https://www.npmjs.com/package/@tencent-weixin/openclaw-weixin

This fork inherits OpenClaw’s license (see `LICENSE` in repo root). Third-party notices: `THIRD_PARTY_NOTICES.md`.

---

## Contributing

1. Do not commit secrets, tokens, or personal `openclaw.json`
2. Run targeted tests above before pushing
3. Prefer PRs against this fork; upstream channel UI changes may be proposed to OpenClaw separately
