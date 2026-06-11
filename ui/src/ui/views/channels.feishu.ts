// Control UI view renders channels.feishu screen content.
import { html, nothing } from "lit";
import { t } from "../../i18n/index.ts";
import { formatRelativeTimestamp } from "../format.ts";
import type { ChannelAccountSnapshot, FeishuStatus } from "../types.ts";
import { renderFeishuChannelConfigSection } from "./channels.feishu.config.ts";
import { renderFeishuSetupPanel } from "./channels.feishu.setup.ts";
import {
  formatNullableBoolean,
  renderSingleAccountChannelCard,
  resolveChannelConfigured,
} from "./channels.shared.ts";
import type { ChannelsProps } from "./channels.types.ts";

type FeishuAccountProbe = {
  ok?: boolean;
  appId?: string;
  botName?: string;
  botOpenId?: string;
  error?: string;
};

type FeishuAccountExtra = {
  appId?: string;
  domain?: string;
  port?: number | null;
};

function readAccountProbe(account: ChannelAccountSnapshot): FeishuAccountProbe | null {
  if (!account.probe || typeof account.probe !== "object") {
    return null;
  }
  return account.probe as FeishuAccountProbe;
}

function readAccountExtra(account: ChannelAccountSnapshot): FeishuAccountExtra | null {
  const extra = (account as { extra?: unknown }).extra;
  if (!extra || typeof extra !== "object") {
    return null;
  }
  return extra as FeishuAccountExtra;
}

function formatDomainLabel(domain: unknown): string {
  if (typeof domain !== "string" || !domain.trim()) {
    return t("common.na");
  }
  return domain;
}

function renderFeishuAccountCard(account: ChannelAccountSnapshot) {
  const probe = readAccountProbe(account);
  const extra = readAccountExtra(account);
  const label = account.name || probe?.botName || account.accountId;
  const subtitle = probe?.botOpenId
    ? probe.botOpenId
    : extra?.appId
      ? extra.appId
      : account.accountId;

  return html`
    <div class="account-card">
      <div class="account-card-header">
        <div class="account-card-title">${label}</div>
        <div class="account-card-id">${subtitle}</div>
      </div>
      <div class="status-list account-card-status">
        <div>
          <span class="label">${t("common.running")}</span>
          <span>${account.running ? t("common.yes") : t("common.no")}</span>
        </div>
        <div>
          <span class="label">${t("common.configured")}</span>
          <span>${account.configured ? t("common.yes") : t("common.no")}</span>
        </div>
        <div>
          <span class="label">${t("common.connected")}</span>
          <span
            >${account.connected === true
              ? t("common.yes")
              : account.connected === false
                ? t("common.no")
                : t("common.na")}</span
          >
        </div>
        <div>
          <span class="label">${t("channels.feishu.domain")}</span>
          <span>${formatDomainLabel(extra?.domain)}</span>
        </div>
        <div>
          <span class="label">${t("common.mode")}</span>
          <span>${account.mode ?? t("common.na")}</span>
        </div>
        <div>
          <span class="label">${t("common.lastInbound")}</span>
          <span
            >${account.lastInboundAt
              ? formatRelativeTimestamp(account.lastInboundAt)
              : t("common.na")}</span
          >
        </div>
        ${probe
          ? html`
              <div>
                <span class="label">${t("common.probe")}</span>
                <span>${probe.ok ? t("common.probeOk") : t("common.probeFailed")}</span>
              </div>
            `
          : nothing}
        ${account.lastError
          ? html` <div class="account-card-error">${account.lastError}</div> `
          : nothing}
      </div>
    </div>
  `;
}

export function renderFeishuCard(params: {
  props: ChannelsProps;
  feishu?: FeishuStatus;
  feishuAccounts: ChannelAccountSnapshot[];
  accountCountLabel: unknown;
}) {
  const { props, feishu, feishuAccounts, accountCountLabel } = params;
  const hasMultipleAccounts = feishuAccounts.length > 1;
  const configured = resolveChannelConfigured("feishu", props);
  const defaultAccount = feishuAccounts[0];
  const defaultProbe = defaultAccount ? readAccountProbe(defaultAccount) : null;

  if (hasMultipleAccounts) {
    return html`
      <div class="card">
        <div class="card-title">${t("channels.feishu.title")}</div>
        <div class="card-sub">${t("channels.feishu.subtitle")}</div>
        ${accountCountLabel}

        <div class="account-card-list">
          ${feishuAccounts.map((account) => renderFeishuAccountCard(account))}
        </div>

        ${feishu?.lastError
          ? html`<div class="callout danger" style="margin-top: 12px;">${feishu.lastError}</div>`
          : nothing}
        ${feishu?.probe
          ? html`<div class="callout" style="margin-top: 12px;">
              ${feishu.probe.ok ? t("common.probeOk") : t("common.probeFailed")} ·
              ${feishu.probe.botName ?? ""} ${feishu.probe.error ?? ""}
            </div>`
          : nothing}
        ${renderFeishuSetupPanel(props)} ${renderFeishuChannelConfigSection(props)}

        <div class="row" style="margin-top: 12px;">
          <button class="btn" @click=${() => props.onRefresh(true)}>${t("common.probe")}</button>
        </div>
      </div>
    `;
  }

  return renderSingleAccountChannelCard({
    title: t("channels.feishu.title"),
    subtitle: t("channels.feishu.subtitle"),
    accountCountLabel,
    statusRows: [
      { label: t("common.configured"), value: formatNullableBoolean(configured) },
      { label: t("common.running"), value: feishu?.running ? t("common.yes") : t("common.no") },
      {
        label: t("common.connected"),
        value:
          feishu?.connected === true
            ? t("common.yes")
            : feishu?.connected === false
              ? t("common.no")
              : t("common.na"),
      },
      {
        label: t("channels.feishu.botName"),
        value: defaultProbe?.botName ?? feishu?.probe?.botName ?? t("common.na"),
      },
      {
        label: t("channels.feishu.domain"),
        value: formatDomainLabel(readAccountExtra(defaultAccount ?? {})?.domain),
      },
      {
        label: t("common.mode"),
        value: defaultAccount?.mode ?? t("common.na"),
      },
      {
        label: t("common.lastInbound"),
        value: defaultAccount?.lastInboundAt
          ? formatRelativeTimestamp(defaultAccount.lastInboundAt)
          : t("common.na"),
      },
      {
        label: t("common.lastProbe"),
        value: defaultAccount?.lastProbeAt
          ? formatRelativeTimestamp(defaultAccount.lastProbeAt)
          : t("common.na"),
      },
    ],
    lastError: feishu?.lastError ?? defaultAccount?.lastError,
    secondaryCallout: feishu?.probe
      ? html`<div class="callout" style="margin-top: 12px;">
          ${feishu.probe.ok ? t("common.probeOk") : t("common.probeFailed")} ·
          ${feishu.probe.botName ?? ""} ${feishu.probe.error ?? ""}
        </div>`
      : nothing,
    extraContent: renderFeishuSetupPanel(props),
    configSection: renderFeishuChannelConfigSection(props),
    footer: html`<div class="row" style="margin-top: 12px;">
      <button class="btn" @click=${() => props.onRefresh(true)}>${t("common.probe")}</button>
    </div>`,
  });
}
