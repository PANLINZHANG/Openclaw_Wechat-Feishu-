// Control UI view for custom OpenAI-compatible model endpoints (multi-model).
import { html, nothing } from "lit";
import { t } from "../../i18n/index.ts";
import type { CustomModelEntry } from "../controllers/model-setup.ts";
import { QWEN3_CUSTOM_PROVIDER_ID } from "../controllers/model-setup.ts";

export type ModelSetupProps = {
  connected: boolean;
  loading: boolean;
  saving: boolean;
  entries: CustomModelEntry[];
  defaultEntryId: string;
  primaryModel?: string | null;
  error?: string | null;
  success?: string | null;
  onEntryChange: (id: string, field: keyof CustomModelEntry, value: string) => void;
  onSetDefault: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onSave: () => void;
  onReload: () => void;
};

export function renderModelSetup(props: ModelSetupProps) {
  const disabled = !props.connected || props.loading || props.saving;
  return html`
    <section class="card">
      <div class="row" style="justify-content: space-between; align-items: flex-start;">
        <div>
          <div class="card-title">${t("modelSetup.title")}</div>
          <div class="card-sub">${t("modelSetup.subtitle")}</div>
        </div>
        <button class="btn" ?disabled=${disabled} @click=${props.onReload}>
          ${props.loading ? t("common.loading") : t("common.refresh")}
        </button>
      </div>

      ${props.error
        ? html`<div class="callout danger" style="margin-top: 12px;">${props.error}</div>`
        : nothing}
      ${props.success
        ? html`<div class="callout success" style="margin-top: 12px;">${props.success}</div>`
        : nothing}

      <div class="model-setup-list" style="margin-top: 16px; display: grid; gap: 16px;">
        ${props.entries.length === 0
          ? html`<div class="muted">${t("modelSetup.empty")}</div>`
          : props.entries.map((entry) => renderModelSetupEntry(props, entry, disabled))}
      </div>

      <div class="row" style="margin-top: 16px; gap: 12px; flex-wrap: wrap; align-items: center;">
        <button class="btn" ?disabled=${disabled} @click=${props.onAdd}>
          ${t("modelSetup.add")}
        </button>
        <button
          class="btn primary"
          ?disabled=${disabled || props.entries.length === 0}
          @click=${props.onSave}
        >
          ${props.saving ? t("common.saving") : t("modelSetup.save")}
        </button>
        ${props.primaryModel
          ? html`<span class="muted"
              >${t("modelSetup.currentPrimary", { model: props.primaryModel })}</span
            >`
          : nothing}
      </div>

      <div class="muted" style="margin-top: 16px; line-height: 1.5;">
        ${t("modelSetup.providerHint", {
          provider: `${QWEN3_CUSTOM_PROVIDER_ID} / ${t("modelSetup.customProviderPrefix")}`,
        })}
      </div>
    </section>
  `;
}

function renderModelSetupEntry(props: ModelSetupProps, entry: CustomModelEntry, disabled: boolean) {
  const isDefault = entry.id === props.defaultEntryId;
  return html`
    <article class="card" style="padding: 16px;">
      <div
        class="row"
        style="justify-content: space-between; align-items: center; margin-bottom: 12px;"
      >
        <label class="row" style="gap: 8px; align-items: center; cursor: pointer;">
          <input
            type="radio"
            name="model-setup-default"
            .checked=${isDefault}
            ?disabled=${disabled}
            @change=${() => props.onSetDefault(entry.id)}
          />
          <span>${isDefault ? t("modelSetup.defaultModel") : t("modelSetup.setDefault")}</span>
        </label>
        <button
          class="btn danger"
          type="button"
          ?disabled=${disabled}
          @click=${() => props.onRemove(entry.id)}
        >
          ${t("modelSetup.remove")}
        </button>
      </div>

      <div class="form-grid">
        <label class="field">
          <span class="field-label">${t("modelSetup.modelName")}</span>
          <input
            class="input"
            type="text"
            .value=${entry.modelName}
            placeholder="qwen3-vl-flash"
            ?disabled=${disabled}
            @input=${(event: Event) => {
              const target = event.target as HTMLInputElement;
              props.onEntryChange(entry.id, "modelName", target.value);
            }}
          />
        </label>

        <label class="field">
          <span class="field-label">${t("modelSetup.baseUrl")}</span>
          <input
            class="input"
            type="url"
            .value=${entry.baseUrl}
            placeholder="https://dashscope.aliyuncs.com/compatible-mode/v1"
            ?disabled=${disabled}
            @input=${(event: Event) => {
              const target = event.target as HTMLInputElement;
              props.onEntryChange(entry.id, "baseUrl", target.value);
            }}
          />
        </label>

        <label class="field">
          <span class="field-label">${t("modelSetup.apiKey")}</span>
          <input
            class="input"
            type="password"
            .value=${entry.apiKey}
            placeholder="sk-..."
            ?disabled=${disabled}
            @input=${(event: Event) => {
              const target = event.target as HTMLInputElement;
              props.onEntryChange(entry.id, "apiKey", target.value);
            }}
          />
          <span class="muted field-hint">${t("modelSetup.apiKeyHint")}</span>
        </label>
      </div>
    </article>
  `;
}
