// Control UI channel manager overview and per-channel actions.
import { html, nothing } from "lit";
import { t } from "../../i18n/index.ts";
import { resolveChannelConfigValue } from "./channel-config-extras.ts";
import { formatNullableBoolean, resolveChannelDisplayState } from "./channels.shared.ts";
import type { ChannelKey, ChannelsProps } from "./channels.types.ts";

export type ConfiguredChannelEntry = {
  id: ChannelKey;
  label: string;
  enabled: boolean | null;
  configured: boolean | null;
  hasConfigSection: boolean;
};

export function resolveConfiguredChannelEntries(props: ChannelsProps): ConfiguredChannelEntry[] {
  const configChannels = props.configForm?.channels;
  const configIds =
    configChannels && typeof configChannels === "object" && !Array.isArray(configChannels)
      ? Object.keys(configChannels as Record<string, unknown>)
      : [];
  const snapshotIds = props.snapshot?.channelMeta?.map((entry) => entry.id) ?? [];
  const fallbackIds = props.snapshot?.channelOrder ?? [];
  const ids = Array.from(new Set([...snapshotIds, ...configIds, ...fallbackIds]));
  const labels = props.snapshot?.channelLabels ?? {};

  return ids.map((id) => {
    const section = resolveChannelConfigValue(props.configForm, id);
    const display = resolveChannelDisplayState(id, props);
    const enabled =
      typeof section?.enabled === "boolean"
        ? section.enabled
        : display.configured === false
          ? false
          : null;
    return {
      id,
      label: labels[id] ?? id,
      enabled,
      configured: display.configured,
      hasConfigSection: Boolean(section && Object.keys(section).length > 0),
    };
  });
}

function isChannelEnabled(entry: ConfiguredChannelEntry): boolean {
  return entry.enabled !== false;
}

export function renderChannelsManager(props: ChannelsProps) {
  const entries = resolveConfiguredChannelEntries(props);
  const busy = props.channelActionBusy === true;

  return html`
    <section class="card" style="margin-bottom: 18px; grid-column: 1 / -1;">
      <div class="row" style="justify-content: space-between; align-items: flex-start;">
        <div>
          <div class="card-title">${t("channels.manager.title")}</div>
          <div class="card-sub">${t("channels.manager.subtitle")}</div>
        </div>
        <button class="btn" ?disabled=${props.loading} @click=${() => props.onRefresh(true)}>
          ${props.loading ? t("common.refreshing") : t("common.refresh")}
        </button>
      </div>
      ${props.channelActionMessage
        ? html`<div class="callout danger" style="margin-top: 12px;">
            ${props.channelActionMessage}
          </div>`
        : nothing}
      ${entries.length === 0
        ? html`<div class="callout info" style="margin-top: 12px;">
            ${t("channels.manager.empty")}
          </div>`
        : html`
            <div class="channel-manager-list" style="margin-top: 16px;">
              ${entries.map((entry) => renderChannelManagerRow(entry, props, busy))}
            </div>
          `}
    </section>
  `;
}

function renderChannelManagerRow(
  entry: ConfiguredChannelEntry,
  props: ChannelsProps,
  busy: boolean,
) {
  const enabled = isChannelEnabled(entry);
  return html`
    <div class="account-card channel-manager-row">
      <div class="account-card-header">
        <div class="account-card-title">${entry.label}</div>
        <div class="account-card-id">${entry.id}</div>
      </div>
      <div class="status-list account-card-status">
        <div>
          <span class="label">${t("common.configured")}</span>
          <span>${formatNullableBoolean(entry.configured)}</span>
        </div>
        <div>
          <span class="label">${t("common.enabled")}</span>
          <span>${enabled ? t("common.yes") : t("common.no")}</span>
        </div>
      </div>
      <div class="row" style="margin-top: 12px; flex-wrap: wrap; gap: 8px;">
        <button
          class="btn"
          ?disabled=${busy}
          @click=${() => props.onChannelSetEnabled(entry.id, !enabled)}
        >
          ${enabled ? t("channels.manager.disable") : t("channels.manager.enable")}
        </button>
        ${entry.hasConfigSection
          ? html`<button
              class="btn danger"
              ?disabled=${busy}
              @click=${() => props.onChannelRemove(entry.id)}
            >
              ${t("channels.manager.remove")}
            </button>`
          : nothing}
      </div>
    </div>
  `;
}
