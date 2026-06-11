// Control UI view renders channels screen content.
import { html } from "lit";
import { t } from "../../i18n/index.ts";
import type { ConfigUiHints } from "../types.ts";
import { formatChannelExtraValue, resolveChannelConfigValue } from "./channel-config-extras.ts";
import type { ChannelsProps } from "./channels.types.ts";
import { analyzeConfigSchema, renderNode, schemaType, type JsonSchema } from "./config-form.ts";

export type ChannelConfigFormProps = {
  channelId: string;
  configValue: Record<string, unknown> | null;
  schema: unknown;
  uiHints: ConfigUiHints;
  disabled: boolean;
  onPatch: (path: Array<string | number>, value: unknown) => void;
  /** When set, only render these top-level channel config keys. */
  includeKeys?: readonly string[];
};

function resolveSchemaNode(
  schema: JsonSchema | null,
  path: Array<string | number>,
): JsonSchema | null {
  let current = schema;
  for (const key of path) {
    if (!current) {
      return null;
    }
    const type = schemaType(current);
    if (type === "object") {
      const properties = current.properties ?? {};
      if (typeof key === "string" && properties[key]) {
        current = properties[key];
        continue;
      }
      const additional = current.additionalProperties;
      if (typeof key === "string" && additional && typeof additional === "object") {
        current = additional;
        continue;
      }
      return null;
    }
    if (type === "array") {
      if (typeof key !== "number") {
        return null;
      }
      const items = Array.isArray(current.items) ? current.items[0] : current.items;
      current = items ?? null;
      continue;
    }
    return null;
  }
  return current;
}

function resolveChannelValue(
  config: Record<string, unknown>,
  channelId: string,
): Record<string, unknown> {
  return resolveChannelConfigValue(config, channelId) ?? {};
}

function narrowSchemaProperties(
  node: JsonSchema,
  includeKeys: readonly string[],
): JsonSchema | null {
  if (schemaType(node) !== "object") {
    return null;
  }
  const properties = node.properties ?? {};
  const picked: Record<string, JsonSchema> = {};
  for (const key of includeKeys) {
    if (properties[key]) {
      picked[key] = properties[key];
    }
  }
  if (Object.keys(picked).length === 0) {
    return null;
  }
  const includeSet = new Set(includeKeys);
  const required = Array.isArray(node.required)
    ? node.required.filter((key) => typeof key === "string" && includeSet.has(key))
    : undefined;
  return {
    ...node,
    properties: picked,
    ...(required ? { required } : {}),
  };
}

const EXTRA_CHANNEL_FIELDS = ["groupPolicy", "streamMode", "dmPolicy"] as const;

function renderExtraChannelFields(value: Record<string, unknown>) {
  const entries = EXTRA_CHANNEL_FIELDS.flatMap((field) => {
    if (!(field in value)) {
      return [];
    }
    return [[field, value[field]]] as Array<[string, unknown]>;
  });
  if (entries.length === 0) {
    return null;
  }
  return html`
    <div class="status-list" style="margin-top: 12px;">
      ${entries.map(
        ([field, raw]) => html`
          <div>
            <span class="label">${field}</span>
            <span>${formatChannelExtraValue(raw)}</span>
          </div>
        `,
      )}
    </div>
  `;
}

export function renderChannelConfigForm(props: ChannelConfigFormProps) {
  const analysis = analyzeConfigSchema(props.schema);
  const normalized = analysis.schema;
  if (!normalized) {
    return html` <div class="callout danger">Schema unavailable. Use Raw.</div> `;
  }
  const baseNode = resolveSchemaNode(normalized, ["channels", props.channelId]);
  if (!baseNode) {
    return html` <div class="callout danger">Channel config schema unavailable.</div> `;
  }
  const node =
    props.includeKeys && props.includeKeys.length > 0
      ? narrowSchemaProperties(baseNode, props.includeKeys)
      : baseNode;
  if (!node) {
    return html` <div class="callout danger">Channel config schema unavailable.</div> `;
  }
  const configValue = props.configValue ?? {};
  const value = resolveChannelValue(configValue, props.channelId);
  return html`
    <div class="config-form">
      ${renderNode({
        schema: node,
        value,
        path: ["channels", props.channelId],
        hints: props.uiHints,
        unsupported: new Set(analysis.unsupportedPaths),
        disabled: props.disabled,
        showLabel: false,
        onPatch: props.onPatch,
      })}
    </div>
    ${renderExtraChannelFields(value)}
  `;
}

export function renderChannelConfigActions(props: ChannelsProps) {
  const disabled = props.configSaving || props.configSchemaLoading;
  return html`
    <div class="row" style="margin-top: 12px;">
      <button
        class="btn primary"
        ?disabled=${disabled || !props.configFormDirty}
        @click=${() => props.onConfigSave()}
      >
        ${props.configSaving ? t("common.saving") : t("common.save")}
      </button>
      <button class="btn" ?disabled=${disabled} @click=${() => props.onConfigReload()}>
        ${t("common.reload")}
      </button>
    </div>
  `;
}

export function renderChannelConfigSection(params: {
  channelId: string;
  props: ChannelsProps;
  renderForm?: (formProps: ChannelConfigFormProps) => ReturnType<typeof renderChannelConfigForm>;
}) {
  const { channelId, props, renderForm } = params;
  const disabled = props.configSaving || props.configSchemaLoading;
  const formProps: ChannelConfigFormProps = {
    channelId,
    configValue: props.configForm,
    schema: props.configSchema,
    uiHints: props.configUiHints,
    disabled,
    onPatch: props.onConfigPatch,
  };
  return html`
    <div style="margin-top: 16px;">
      ${props.configSchemaLoading
        ? html` <div class="muted">Loading config schema…</div> `
        : renderForm
          ? renderForm(formProps)
          : renderChannelConfigForm(formProps)}
      ${renderChannelConfigActions(props)}
    </div>
  `;
}
