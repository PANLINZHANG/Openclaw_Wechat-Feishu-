// Control UI view renders WeChat (openclaw-weixin) channel card.
import { html } from "lit";
import { t } from "../../i18n/index.ts";
import { formatRelativeTimestamp } from "../format.ts";
import type { ChannelAccountSnapshot } from "../types.ts";
import { renderChannelConfigSection } from "./channels.config.ts";
import {
  formatNullableBoolean,
  renderSingleAccountChannelCard,
  resolveChannelConfigured,
} from "./channels.shared.ts";
import type { ChannelsProps } from "./channels.types.ts";
import { renderWeixinSetupPanel, WEIXIN_CHANNEL_ID } from "./channels.weixin.setup.ts";

export function renderWeixinCard(params: {
  props: ChannelsProps;
  weixinAccounts: ChannelAccountSnapshot[];
  accountCountLabel: unknown;
}) {
  const { props, weixinAccounts, accountCountLabel } = params;
  const configured = resolveChannelConfigured(WEIXIN_CHANNEL_ID, props);
  const primaryAccount = weixinAccounts[0];
  const channelStatus = (
    props.snapshot?.channels as Record<string, { running?: boolean; connected?: boolean }> | null
  )?.[WEIXIN_CHANNEL_ID];

  return renderSingleAccountChannelCard({
    title: t("channels.weixin.title"),
    subtitle: t("channels.weixin.subtitle"),
    accountCountLabel,
    statusRows: [
      { label: t("common.configured"), value: formatNullableBoolean(configured) },
      {
        label: t("common.running"),
        value: channelStatus?.running ? t("common.yes") : t("common.no"),
      },
      {
        label: t("common.connected"),
        value:
          channelStatus?.connected === true
            ? t("common.yes")
            : channelStatus?.connected === false
              ? t("common.no")
              : t("common.na"),
      },
      {
        label: t("channels.weixin.accountId"),
        value: primaryAccount?.accountId ?? t("common.na"),
      },
      {
        label: t("common.lastInbound"),
        value: primaryAccount?.lastInboundAt
          ? formatRelativeTimestamp(primaryAccount.lastInboundAt)
          : t("common.na"),
      },
      {
        label: t("common.lastOutbound"),
        value: primaryAccount?.lastOutboundAt
          ? formatRelativeTimestamp(primaryAccount.lastOutboundAt)
          : t("common.na"),
      },
    ],
    lastError: primaryAccount?.lastError ?? null,
    extraContent: renderWeixinSetupPanel(props, { channelRunning: channelStatus?.running ?? null }),
    configSection: renderChannelConfigSection({ channelId: WEIXIN_CHANNEL_ID, props }),
    footer: html`<div class="row" style="margin-top: 12px;">
      <button class="btn" @click=${() => props.onRefresh(true)}>${t("common.probe")}</button>
    </div>`,
  });
}
