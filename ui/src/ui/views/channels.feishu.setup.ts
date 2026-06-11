// Control UI Feishu credential setup panel.
import { html, nothing } from "lit";
import { t } from "../../i18n/index.ts";
import { resolveChannelConfigValue } from "./channel-config-extras.ts";
import type { ChannelsProps } from "./channels.types.ts";

function readConfiguredAppId(props: ChannelsProps): string {
  const draft = props.feishuAppIdDraft;
  if (typeof draft === "string") {
    return draft;
  }
  const feishu = resolveChannelConfigValue(props.configForm, "feishu");
  const appId = feishu?.appId;
  return typeof appId === "string" ? appId : "";
}

function readConfiguredAppSecret(props: ChannelsProps): string {
  const draft = props.feishuAppSecretDraft;
  if (typeof draft === "string") {
    return draft;
  }
  const feishu = resolveChannelConfigValue(props.configForm, "feishu");
  const appSecret = feishu?.appSecret;
  if (typeof appSecret === "string") {
    return appSecret;
  }
  return "";
}

function isRedactedSecret(value: string): boolean {
  return value === "__OPENCLAW_REDACTED__" || value === "***";
}

export function renderFeishuSetupPanel(props: ChannelsProps) {
  const busy = props.channelActionBusy === true;
  const appId = readConfiguredAppId(props);
  const appSecret = readConfiguredAppSecret(props);
  const secretIsRedacted = isRedactedSecret(appSecret);

  return html`
    <section class="card channel-setup-panel" style="margin-top: 16px;">
      <div class="card-title">${t("channels.feishu.setup.title")}</div>
      <div class="card-sub">${t("channels.feishu.setup.subtitle")}</div>

      <div class="config-form" style="margin-top: 12px;">
        <label class="field">
          <span class="field-label">App ID</span>
          <input
            class="field-input"
            type="text"
            .value=${appId}
            placeholder="cli_xxx"
            ?disabled=${busy}
            @input=${(event: Event) =>
              props.onFeishuAppIdChange((event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="field">
          <span class="field-label">App Secret</span>
          <input
            class="field-input"
            type="password"
            .value=${secretIsRedacted ? "" : appSecret}
            placeholder=${secretIsRedacted ? t("channels.feishu.setup.secretConfigured") : ""}
            ?disabled=${busy}
            @input=${(event: Event) =>
              props.onFeishuAppSecretChange((event.target as HTMLInputElement).value)}
          />
        </label>
      </div>

      <div class="row" style="margin-top: 12px; flex-wrap: wrap; gap: 8px;">
        <button
          class="btn primary"
          ?disabled=${busy || !appId.trim() || (!secretIsRedacted && !appSecret.trim())}
          @click=${() => props.onFeishuSaveCredentials()}
        >
          ${busy ? t("common.saving") : t("channels.feishu.setup.save")}
        </button>
        <button class="btn" ?disabled=${busy} @click=${() => props.onFeishuClearCredentials()}>
          ${t("channels.feishu.setup.clear")}
        </button>
        <button
          class="btn"
          ?disabled=${busy}
          @click=${() => props.onChannelSetEnabled("feishu", false)}
        >
          ${t("channels.manager.disable")}
        </button>
        <button
          class="btn danger"
          ?disabled=${busy}
          @click=${() => props.onChannelRemove("feishu")}
        >
          ${t("channels.manager.remove")}
        </button>
      </div>
      ${secretIsRedacted
        ? html`<div class="muted" style="margin-top: 8px;">
            ${t("channels.feishu.setup.secretConfiguredHint")}
          </div>`
        : nothing}
    </section>
  `;
}
