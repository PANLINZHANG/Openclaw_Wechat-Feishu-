// Control UI WeChat QR login and channel management panel.
import { html, nothing } from "lit";
import { t } from "../../i18n/index.ts";
import type { ChannelsProps } from "./channels.types.ts";

export const WEIXIN_CHANNEL_ID = "openclaw-weixin";

function renderWeixinQrImage(qrDataUrl: string) {
  return html`<div class="qr-wrap"><img src=${qrDataUrl} alt="WeChat QR" /></div>`;
}

export function renderWeixinSetupPanel(
  props: ChannelsProps,
  options: { channelRunning?: boolean | null } = {},
) {
  const busy = props.weixinBusy === true || props.channelActionBusy === true;
  const hasQr = props.weixinQrDataUrl != null;
  const linked = props.weixinConnected === true;
  const showResume = options.channelRunning === false;

  return html`
    <section class="card channel-setup-panel" style="margin-top: 16px;">
      <div class="card-title">${t("channels.weixin.setup.title")}</div>
      <div class="card-sub">${t("channels.weixin.setup.subtitle")}</div>

      ${props.weixinMessage
        ? html`<div class="callout" style="margin-top: 12px;">${props.weixinMessage}</div>`
        : nothing}
      ${props.weixinQrDataUrl ? renderWeixinQrImage(props.weixinQrDataUrl) : nothing}
      ${props.weixinQrLink
        ? html`
            <div class="muted" style="margin-top: 8px;">
              ${t("channels.weixin.setup.linkFallback")}
            </div>
            <div class="muted" style="margin-top: 4px; word-break: break-all;">
              <a href=${props.weixinQrLink} target="_blank" rel="noreferrer noopener"
                >${props.weixinQrLink}</a
              >
            </div>
          `
        : nothing}

      <div class="row" style="margin-top: 12px; flex-wrap: wrap; gap: 8px;">
        ${linked
          ? html`<button class="btn" ?disabled=${busy} @click=${() => props.onWeixinStart(true)}>
              ${t("channels.weixin.setup.relink")}
            </button>`
          : html`<button
              class="btn primary"
              ?disabled=${busy}
              @click=${() => props.onWeixinStart(false)}
            >
              ${busy ? t("common.working") : t("common.showQr")}
            </button>`}
        ${hasQr
          ? html`<button class="btn" ?disabled=${busy} @click=${() => props.onWeixinWait()}>
              ${t("common.waitForScan")}
            </button>`
          : nothing}
        ${showResume
          ? html`<button
              class="btn primary"
              ?disabled=${busy}
              @click=${() => props.onWeixinResume()}
            >
              ${t("channels.weixin.setup.resume")}
            </button>`
          : nothing}
        <button
          class="btn"
          ?disabled=${busy}
          @click=${() => props.onChannelSetEnabled(WEIXIN_CHANNEL_ID, false)}
        >
          ${t("channels.manager.disable")}
        </button>
        <button
          class="btn danger"
          ?disabled=${busy}
          @click=${() => props.onChannelRemove(WEIXIN_CHANNEL_ID)}
        >
          ${t("channels.manager.remove")}
        </button>
      </div>
    </section>
  `;
}
