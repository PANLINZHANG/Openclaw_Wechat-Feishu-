// Control UI controller for custom OpenAI-compatible model setup (multi-model).
import { applyConfig, stageConfigPreset, type ConfigState } from "./config.ts";

export const QWEN3_CUSTOM_PROVIDER_ID = "qwen3";
export const UI_CUSTOM_PROVIDER_PREFIX = "ui-custom-";

export type ModelSetupFields = {
  modelName: string;
  baseUrl: string;
  apiKey: string;
};

export type CustomModelEntry = ModelSetupFields & {
  /** Stable UI id; maps to provider `ui-custom-<id>` unless legacy `qwen3`. */
  id: string;
  /** Persisted provider id when loaded from config (e.g. legacy `qwen3`). */
  providerId?: string;
};

const DEFAULT_MODEL_DEF = {
  reasoning: false,
  input: ["text"],
  contextWindow: 128_000,
  maxTokens: 8192,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function normalizeModelSetupBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export function isUiManagedProviderId(providerId: string): boolean {
  return (
    providerId === QWEN3_CUSTOM_PROVIDER_ID || providerId.startsWith(UI_CUSTOM_PROVIDER_PREFIX)
  );
}

export function isUiManagedModelRef(modelRef: string): boolean {
  const slash = modelRef.indexOf("/");
  if (slash <= 0) {
    return false;
  }
  return isUiManagedProviderId(modelRef.slice(0, slash));
}

export function resolveCustomModelProviderId(entry: CustomModelEntry): string {
  if (entry.providerId && isUiManagedProviderId(entry.providerId)) {
    return entry.providerId;
  }
  if (entry.id === QWEN3_CUSTOM_PROVIDER_ID) {
    return QWEN3_CUSTOM_PROVIDER_ID;
  }
  return `${UI_CUSTOM_PROVIDER_PREFIX}${entry.id}`;
}

export function buildCustomModelRef(entry: CustomModelEntry): string {
  return `${resolveCustomModelProviderId(entry)}/${entry.modelName.trim()}`;
}

export function createEmptyCustomModelEntry(id = ""): CustomModelEntry {
  return {
    id,
    modelName: "",
    baseUrl: "",
    apiKey: "",
  };
}

export function createCustomModelEntryId(
  modelName: string,
  existingIds: ReadonlySet<string>,
): string {
  const slug =
    modelName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "model";
  let candidate = slug;
  let suffix = 2;
  while (existingIds.has(candidate) || candidate === QWEN3_CUSTOM_PROVIDER_ID) {
    candidate = `${slug}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function readProviderModelEntry(provider: Record<string, unknown>): ModelSetupFields | null {
  const modelList = Array.isArray(provider.models) ? provider.models : [];
  const first = asRecord(modelList[0]);
  const modelName = first && typeof first.id === "string" ? first.id : "";
  if (!modelName) {
    return null;
  }
  return {
    modelName,
    baseUrl: typeof provider.baseUrl === "string" ? provider.baseUrl : "",
    apiKey: typeof provider.apiKey === "string" ? provider.apiKey : "",
  };
}

export function readCustomModelEntries(config: Record<string, unknown> | null): CustomModelEntry[] {
  if (!config) {
    return [];
  }
  const models = asRecord(config.models);
  const providers = models ? asRecord(models.providers) : null;
  if (!providers) {
    return [];
  }

  const entries: CustomModelEntry[] = [];
  for (const [providerId, rawProvider] of Object.entries(providers)) {
    if (!isUiManagedProviderId(providerId)) {
      continue;
    }
    const provider = asRecord(rawProvider);
    if (!provider) {
      continue;
    }
    const fields = readProviderModelEntry(provider);
    if (!fields) {
      continue;
    }
    const id =
      providerId === QWEN3_CUSTOM_PROVIDER_ID
        ? QWEN3_CUSTOM_PROVIDER_ID
        : providerId.startsWith(UI_CUSTOM_PROVIDER_PREFIX)
          ? providerId.slice(UI_CUSTOM_PROVIDER_PREFIX.length)
          : providerId;
    entries.push({
      id,
      providerId,
      ...fields,
    });
  }

  return entries.toSorted((left, right) => left.modelName.localeCompare(right.modelName));
}

/** @deprecated Use readCustomModelEntries; kept for single-field callers. */
export function readModelSetupFields(config: Record<string, unknown> | null): ModelSetupFields {
  const first = readCustomModelEntries(config)[0];
  if (!first) {
    return createEmptyCustomModelEntry();
  }
  return {
    modelName: first.modelName,
    baseUrl: first.baseUrl,
    apiKey: first.apiKey,
  };
}

function collectUiManagedProviderIds(config: Record<string, unknown> | null): string[] {
  const models = config ? asRecord(config.models) : null;
  const providers = models ? asRecord(models.providers) : null;
  if (!providers) {
    return [];
  }
  return Object.keys(providers).filter(isUiManagedProviderId);
}

function collectUiManagedModelRefs(config: Record<string, unknown> | null): string[] {
  const agents = config ? asRecord(config.agents) : null;
  const defaults = agents ? asRecord(agents.defaults) : null;
  const models = defaults ? asRecord(defaults.models) : null;
  if (!models) {
    return [];
  }
  return Object.keys(models).filter(isUiManagedModelRef);
}

function resolveDefaultEntryId(
  entries: CustomModelEntry[],
  config: Record<string, unknown> | null,
): string {
  if (entries.length === 0) {
    return "";
  }
  const agents = config ? asRecord(config.agents) : null;
  const defaults = agents ? asRecord(agents.defaults) : null;
  const model = defaults ? asRecord(defaults.model) : null;
  const primary = model && typeof model.primary === "string" ? model.primary : "";
  const matched = entries.find((entry) => buildCustomModelRef(entry) === primary);
  if (matched) {
    return matched.id;
  }
  return entries[0]?.id ?? "";
}

export function buildModelSetupPreset(
  entries: CustomModelEntry[],
  options?: { defaultEntryId?: string; existingConfig?: Record<string, unknown> | null },
): Record<string, unknown> {
  const providersPatch: Record<string, unknown> = {};
  const modelsAllowlistPatch: Record<string, unknown> = {};
  const existingConfig = options?.existingConfig ?? null;

  for (const providerId of collectUiManagedProviderIds(existingConfig)) {
    providersPatch[providerId] = null;
  }
  for (const modelRef of collectUiManagedModelRefs(existingConfig)) {
    modelsAllowlistPatch[modelRef] = null;
  }

  const defaultEntryId =
    options?.defaultEntryId?.trim() || resolveDefaultEntryId(entries, existingConfig);
  let primaryRef = "";

  for (const entry of entries) {
    const providerId = resolveCustomModelProviderId(entry);
    const modelName = entry.modelName.trim();
    const baseUrl = normalizeModelSetupBaseUrl(entry.baseUrl);
    const provider: Record<string, unknown> = {
      baseUrl,
      api: "openai-completions",
      models: [
        {
          id: modelName,
          name: modelName,
          ...DEFAULT_MODEL_DEF,
        },
      ],
    };
    const apiKey = entry.apiKey.trim();
    if (apiKey) {
      provider.apiKey = apiKey;
    }
    providersPatch[providerId] = provider;
    const modelRef = `${providerId}/${modelName}`;
    modelsAllowlistPatch[modelRef] = {};
    if (entry.id === defaultEntryId) {
      primaryRef = modelRef;
    }
  }

  if (!primaryRef && entries.length > 0) {
    primaryRef = buildCustomModelRef(entries[0]!);
  }

  return {
    models: {
      mode: "merge",
      providers: providersPatch,
    },
    agents: {
      defaults: {
        model: {
          primary: primaryRef,
        },
        models: modelsAllowlistPatch,
      },
    },
  };
}

export function validateModelSetupFields(fields: ModelSetupFields): string | null {
  if (!fields.modelName.trim()) {
    return "Model name is required.";
  }
  if (!fields.baseUrl.trim()) {
    return "Base URL is required.";
  }
  try {
    new URL(fields.baseUrl.trim());
  } catch {
    return "Base URL must be a valid URL.";
  }
  return null;
}

export function validateCustomModelEntries(entries: CustomModelEntry[]): string | null {
  if (entries.length === 0) {
    return "Add at least one model.";
  }
  const seenRefs = new Set<string>();
  for (const entry of entries) {
    const error = validateModelSetupFields(entry);
    if (error) {
      return error;
    }
    const ref = buildCustomModelRef(entry);
    if (seenRefs.has(ref)) {
      return `Duplicate model ref: ${ref}`;
    }
    seenRefs.add(ref);
  }
  return null;
}

export async function saveModelSetup(
  state: ConfigState,
  entries: CustomModelEntry[],
  options?: { defaultEntryId?: string },
): Promise<boolean> {
  const error = validateCustomModelEntries(entries);
  if (error) {
    state.lastError = error;
    return false;
  }
  const existingConfig = state.configForm ?? state.configFormOriginal;
  stageConfigPreset(
    state,
    buildModelSetupPreset(entries, {
      defaultEntryId: options?.defaultEntryId,
      existingConfig,
    }),
  );
  return applyConfig(state);
}

export function readPrimaryModelFromConfig(
  config: Record<string, unknown> | null | undefined,
): string | null {
  const agents = config ? asRecord(config.agents) : null;
  const defaults = agents ? asRecord(agents.defaults) : null;
  const model = defaults ? asRecord(defaults.model) : null;
  return model && typeof model.primary === "string" ? model.primary : null;
}

export function hydrateModelSetupDraft(
  target: {
    modelSetupEntries: CustomModelEntry[];
    modelSetupDefaultEntryId: string;
  },
  config: Record<string, unknown> | null,
): void {
  const entries = readCustomModelEntries(config);
  target.modelSetupEntries = entries;
  target.modelSetupDefaultEntryId = resolveDefaultEntryId(entries, config);
}
