// Control UI view renders grouped Feishu channel configuration.
import { html, nothing } from "lit";
import { t } from "../../i18n/index.ts";
import { resolveChannelConfigValue } from "./channel-config-extras.ts";
import {
  renderChannelConfigForm,
  renderChannelConfigSection,
  type ChannelConfigFormProps,
} from "./channels.config.ts";
import type { ChannelsProps } from "./channels.types.ts";

const FEISHU_CREDENTIAL_KEYS = [
  "enabled",
  "appId",
  "appSecret",
  "domain",
  "connectionMode",
] as const;

const FEISHU_WEBHOOK_KEYS = [
  "verificationToken",
  "encryptKey",
  "webhookPath",
  "webhookHost",
  "webhookPort",
] as const;

const FEISHU_ACCESS_KEYS = [
  "dmPolicy",
  "allowFrom",
  "groupPolicy",
  "groupAllowFrom",
  "groupSenderAllowFrom",
  "requireMention",
  "groups",
] as const;

const FEISHU_MESSAGING_KEYS = [
  "renderMode",
  "streaming",
  "blockStreaming",
  "typingIndicator",
  "resolveSenderNames",
  "textChunkLimit",
  "mediaMaxMb",
  "replyInThread",
  "reactionNotifications",
] as const;

const FEISHU_ADVANCED_KEYS = [
  "defaultAccount",
  "accounts",
  "dynamicAgentCreation",
  "tools",
  "groupSessionScope",
  "topicSessionMode",
] as const;

function resolveFeishuConnectionMode(
  configForm: Record<string, unknown> | null | undefined,
): string {
  const feishu = resolveChannelConfigValue(configForm, "feishu");
  const mode = feishu?.connectionMode;
  return typeof mode === "string" && mode.trim() ? mode : "websocket";
}

function renderConfigGroup(
  title: string,
  formProps: ChannelConfigFormProps,
  keys: readonly string[],
) {
  return html`
    <details class="channel-config-group" open>
      <summary class="channel-config-group-title">${title}</summary>
      ${renderChannelConfigForm({ ...formProps, includeKeys: keys })}
    </details>
  `;
}

export function renderFeishuGroupedConfigForm(formProps: ChannelConfigFormProps) {
  const connectionMode = resolveFeishuConnectionMode(formProps.configValue);

  return html`
    <div class="channel-config-groups">
      ${renderConfigGroup(
        t("channels.feishu.config.credentials"),
        formProps,
        FEISHU_CREDENTIAL_KEYS,
      )}
      ${connectionMode === "webhook"
        ? renderConfigGroup(t("channels.feishu.config.webhook"), formProps, FEISHU_WEBHOOK_KEYS)
        : nothing}
      ${renderConfigGroup(t("channels.feishu.config.access"), formProps, FEISHU_ACCESS_KEYS)}
      ${renderConfigGroup(t("channels.feishu.config.messaging"), formProps, FEISHU_MESSAGING_KEYS)}
      ${renderConfigGroup(t("channels.feishu.config.advanced"), formProps, FEISHU_ADVANCED_KEYS)}
      <div class="callout info" style="margin-top: 12px;">
        ${t("channels.feishu.setupHint")}
        <a href="https://docs.openclaw.ai/channels/feishu" target="_blank" rel="noreferrer">
          ${t("common.docs")}
        </a>
      </div>
    </div>
  `;
}

export function renderFeishuChannelConfigSection(props: ChannelsProps) {
  return renderChannelConfigSection({
    channelId: "feishu",
    props,
    renderForm: renderFeishuGroupedConfigForm,
  });
}
