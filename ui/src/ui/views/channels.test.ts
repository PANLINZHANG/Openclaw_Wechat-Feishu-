// Control UI tests cover channels behavior.
import { render } from "lit";
import { describe, expect, it, vi } from "vitest";
import type { WhatsAppStatus } from "../types.ts";
import { renderFeishuGroupedConfigForm } from "./channels.feishu.config.ts";
import { renderFeishuCard } from "./channels.feishu.ts";
import {
  channelEnabled,
  resolveChannelConfigured,
  resolveChannelDisplayState,
} from "./channels.shared.ts";
import type { ChannelsProps } from "./channels.types.ts";
import { WEIXIN_CHANNEL_ID } from "./channels.weixin.setup.ts";
import { renderWeixinCard } from "./channels.weixin.ts";
import { renderWhatsAppCard } from "./channels.whatsapp.ts";

function createProps(snapshot: ChannelsProps["snapshot"]): ChannelsProps {
  return {
    connected: true,
    loading: false,
    snapshot,
    lastError: null,
    lastSuccessAt: null,
    whatsappMessage: null,
    whatsappQrDataUrl: null,
    whatsappConnected: null,
    whatsappBusy: false,
    weixinMessage: null,
    weixinQrDataUrl: null,
    weixinQrLink: null,
    weixinConnected: null,
    weixinBusy: false,
    configSchema: null,
    configSchemaLoading: false,
    configForm: null,
    configUiHints: {},
    configSaving: false,
    configFormDirty: false,
    nostrProfileFormState: null,
    nostrProfileAccountId: null,
    onRefresh: () => {},
    onWhatsAppStart: () => {},
    onWhatsAppWait: () => {},
    onWhatsAppLogout: () => {},
    onWeixinStart: () => {},
    onWeixinWait: () => {},
    onWeixinResume: () => {},
    onConfigPatch: () => {},
    onConfigSave: () => {},
    onConfigReload: () => {},
    onNostrProfileEdit: () => {},
    onNostrProfileCancel: () => {},
    onNostrProfileFieldChange: () => {},
    onNostrProfileSave: () => {},
    onNostrProfileImport: () => {},
    onNostrProfileToggleAdvanced: () => {},
    onFeishuAppIdChange: () => {},
    onFeishuAppSecretChange: () => {},
    onFeishuSaveCredentials: () => {},
    onFeishuClearCredentials: () => {},
    onChannelSetEnabled: () => {},
    onChannelRemove: () => {},
  };
}

function createWhatsAppStatus(overrides: Partial<WhatsAppStatus> = {}): WhatsAppStatus {
  return {
    configured: true,
    linked: false,
    running: false,
    connected: false,
    reconnectAttempts: 0,
    ...overrides,
  };
}

function renderWhatsAppButtons(params: {
  linked?: boolean;
  qrDataUrl?: string | null;
  onWhatsAppStart?: ChannelsProps["onWhatsAppStart"];
}) {
  const whatsapp = createWhatsAppStatus({ linked: params.linked === true });
  const props = createProps({
    ts: Date.now(),
    channelOrder: ["whatsapp"],
    channelLabels: { whatsapp: "WhatsApp" },
    channels: { whatsapp },
    channelAccounts: {},
    channelDefaultAccountId: {},
  });
  props.whatsappQrDataUrl = params.qrDataUrl ?? null;
  if (params.onWhatsAppStart) {
    props.onWhatsAppStart = params.onWhatsAppStart;
  }

  const container = document.createElement("div");
  render(renderWhatsAppCard({ props, whatsapp, accountCountLabel: null }), container);
  const buttons = Array.from(container.querySelectorAll("button"));
  return {
    buttons,
    labels: buttons.map((button) => button.textContent?.trim()),
  };
}

describe("channel display selectors", () => {
  it("returns the channel summary configured flag when present", () => {
    const props = createProps({
      ts: Date.now(),
      channelOrder: ["guildchat"],
      channelLabels: { guildchat: "Guild Chat" },
      channels: { guildchat: { configured: false } },
      channelAccounts: {
        guildchat: [{ accountId: "guild-main", configured: true }],
      },
      channelDefaultAccountId: { guildchat: "guild-main" },
    });

    expect(resolveChannelConfigured("guildchat", props)).toBe(false);
    expect(resolveChannelDisplayState("guildchat", props).configured).toBe(false);
  });

  it("falls back to the default account when the channel summary omits configured", () => {
    const props = createProps({
      ts: Date.now(),
      channelOrder: ["guildchat"],
      channelLabels: { guildchat: "Guild Chat" },
      channels: { guildchat: { running: true } },
      channelAccounts: {
        guildchat: [
          { accountId: "default", configured: false },
          { accountId: "guild-main", configured: true },
        ],
      },
      channelDefaultAccountId: { guildchat: "guild-main" },
    });

    const displayState = resolveChannelDisplayState("guildchat", props);

    expect(resolveChannelConfigured("guildchat", props)).toBe(true);
    expect(displayState.defaultAccount?.accountId).toBe("guild-main");
    expect(channelEnabled("guildchat", props)).toBe(true);
  });

  it("falls back to the first account when no default account id is available", () => {
    const props = createProps({
      ts: Date.now(),
      channelOrder: ["workspace"],
      channelLabels: { workspace: "Workspace" },
      channels: { workspace: { running: true } },
      channelAccounts: {
        workspace: [{ accountId: "workspace-a", configured: true }],
      },
      channelDefaultAccountId: {},
    });

    const displayState = resolveChannelDisplayState("workspace", props);

    expect(resolveChannelConfigured("workspace", props)).toBe(true);
    expect(displayState.defaultAccount?.accountId).toBe("workspace-a");
  });

  it("keeps disabled channels hidden when neither summary nor accounts are active", () => {
    const props = createProps({
      ts: Date.now(),
      channelOrder: ["quietchat"],
      channelLabels: { quietchat: "Quiet Chat" },
      channels: { quietchat: {} },
      channelAccounts: {
        quietchat: [{ accountId: "default", configured: false, running: false, connected: false }],
      },
      channelDefaultAccountId: { quietchat: "default" },
    });

    const displayState = resolveChannelDisplayState("quietchat", props);

    expect(displayState.configured).toBe(false);
    expect(displayState.running).toBeNull();
    expect(displayState.connected).toBeNull();
    expect(channelEnabled("quietchat", props)).toBe(false);
  });
});

describe("Feishu card", () => {
  it("renders grouped config sections and hides webhook fields for websocket mode", () => {
    const props = createProps({
      ts: Date.now(),
      channelOrder: ["feishu"],
      channelLabels: { feishu: "Feishu" },
      channels: {
        feishu: {
          configured: true,
          running: true,
          connected: true,
        },
      },
      channelAccounts: {
        feishu: [
          {
            accountId: "default",
            configured: true,
            running: true,
            connected: true,
            mode: "websocket",
            probe: { ok: true, botName: "Molty" },
          },
        ],
      },
      channelDefaultAccountId: { feishu: "default" },
    });
    props.configForm = {
      channels: {
        feishu: {
          connectionMode: "websocket",
          appId: "cli_test",
        },
      },
    };
    props.configSchema = {
      type: "object",
      properties: {
        channels: {
          type: "object",
          properties: {
            feishu: {
              type: "object",
              properties: {
                enabled: { type: "boolean" },
                appId: { type: "string" },
                appSecret: { type: "string" },
                domain: { type: "string", enum: ["feishu", "lark"] },
                connectionMode: { type: "string", enum: ["websocket", "webhook"] },
                verificationToken: { type: "string" },
                encryptKey: { type: "string" },
                webhookPath: { type: "string" },
                dmPolicy: { type: "string" },
              },
            },
          },
        },
      },
    };

    const card = document.createElement("div");
    render(
      renderFeishuCard({
        props,
        feishu: props.snapshot?.channels.feishu as never,
        feishuAccounts: props.snapshot?.channelAccounts.feishu ?? [],
        accountCountLabel: null,
      }),
      card,
    );

    expect(card.textContent).toContain("Feishu/Lark");
    expect(card.textContent).toContain("Molty");
    expect(card.textContent).toContain("Credentials & connection");
    expect(card.textContent).not.toContain("Webhook");

    const grouped = document.createElement("div");
    render(
      renderFeishuGroupedConfigForm({
        channelId: "feishu",
        configValue: props.configForm,
        schema: props.configSchema,
        uiHints: {},
        disabled: false,
        onPatch: () => {},
      }),
      grouped,
    );
    expect(grouped.textContent).not.toContain("Webhook");
  });

  it("shows webhook config group when connection mode is webhook", () => {
    const grouped = document.createElement("div");
    render(
      renderFeishuGroupedConfigForm({
        channelId: "feishu",
        configValue: {
          channels: {
            feishu: {
              connectionMode: "webhook",
            },
          },
        },
        schema: {
          type: "object",
          properties: {
            channels: {
              type: "object",
              properties: {
                feishu: {
                  type: "object",
                  properties: {
                    connectionMode: { type: "string" },
                    verificationToken: { type: "string" },
                    encryptKey: { type: "string" },
                    webhookPath: { type: "string" },
                  },
                },
              },
            },
          },
        },
        uiHints: {},
        disabled: false,
        onPatch: () => {},
      }),
      grouped,
    );
    expect(grouped.textContent).toContain("Webhook");
  });
});

describe("WhatsApp card actions", () => {
  it("shows QR as the primary action before WhatsApp is linked", () => {
    const onWhatsAppStart = vi.fn();
    const { buttons, labels } = renderWhatsAppButtons({
      linked: false,
      onWhatsAppStart,
    });

    expect(labels).toEqual(["Save", "Reload", "Show QR", "Logout", "Refresh"]);

    const showQr = buttons.find((button) => button.textContent?.trim() === "Show QR");
    expect(showQr).toBeInstanceOf(HTMLButtonElement);
    showQr!.click();
    expect(onWhatsAppStart).toHaveBeenCalledWith(false);
  });

  it("uses relink as the explicit action after WhatsApp is linked", () => {
    const onWhatsAppStart = vi.fn();
    const { buttons, labels } = renderWhatsAppButtons({
      linked: true,
      onWhatsAppStart,
    });

    expect(labels).toEqual(["Save", "Reload", "Relink", "Logout", "Refresh"]);

    const relink = buttons.find((button) => button.textContent?.trim() === "Relink");
    expect(relink).toBeInstanceOf(HTMLButtonElement);
    relink!.click();
    expect(onWhatsAppStart).toHaveBeenCalledWith(true);
  });

  it("shows wait for scan only while a QR is displayed", () => {
    const { labels } = renderWhatsAppButtons({
      linked: false,
      qrDataUrl: "data:image/png;base64,current-qr",
    });

    expect(labels).toEqual(["Save", "Reload", "Show QR", "Wait for scan", "Logout", "Refresh"]);
  });
});

describe("Weixin card", () => {
  it("renders QR login controls and management actions", () => {
    const onWeixinStart = vi.fn();
    const props = createProps({
      ts: Date.now(),
      channelOrder: [WEIXIN_CHANNEL_ID],
      channelLabels: { [WEIXIN_CHANNEL_ID]: "WeChat" },
      channels: {
        [WEIXIN_CHANNEL_ID]: {
          configured: true,
          running: true,
          connected: true,
        },
      },
      channelAccounts: {
        [WEIXIN_CHANNEL_ID]: [
          {
            accountId: "5fdbcaea823d-im-bot",
            configured: true,
            running: true,
            connected: true,
          },
        ],
      },
      channelDefaultAccountId: { [WEIXIN_CHANNEL_ID]: "5fdbcaea823d-im-bot" },
    });
    props.weixinQrDataUrl = "data:image/png;base64,example";
    props.weixinQrLink = "https://liteapp.weixin.qq.com/qrcode/example";
    props.onWeixinStart = onWeixinStart;

    const card = document.createElement("div");
    render(
      renderWeixinCard({
        props,
        weixinAccounts: props.snapshot?.channelAccounts?.[WEIXIN_CHANNEL_ID] ?? [],
        accountCountLabel: null,
      }),
      card,
    );

    expect(card.textContent).toContain("WeChat");
    expect(card.textContent).toContain("5fdbcaea823d-im-bot");
    expect(card.textContent).toContain("Show QR");

    const showQr = Array.from(card.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Show QR",
    );
    expect(showQr).toBeInstanceOf(HTMLButtonElement);
    showQr!.click();
    expect(onWeixinStart).toHaveBeenCalledWith(false);
  });
});
