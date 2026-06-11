// Control UI module implements app channels behavior.
import { resolveControlUiAuthHeader } from "./control-ui-auth.ts";
import {
  clearFeishuCredentials,
  removeChannelConfiguration,
  saveFeishuCredentials,
  setChannelEnabled,
  type ChannelsManagementState,
} from "./controllers/channels-management.ts";
import {
  loadChannels,
  logoutWhatsApp,
  resumeWeixinChannel,
  startWeixinLogin,
  startWhatsAppLogin,
  waitWeixinLogin,
  waitWhatsAppLogin,
  type ChannelsState,
} from "./controllers/channels.ts";
import { loadConfig, saveConfig, type ConfigState } from "./controllers/config.ts";
import type { NostrProfile } from "./types.ts";
import { createNostrProfileFormState } from "./views/channels.nostr-profile-form.ts";

type NostrProfileFormState = ReturnType<typeof createNostrProfileFormState> | null;

type ChannelsActionHost = ChannelsState &
  ConfigState &
  ChannelsManagementState & {
    hello?: { auth?: { deviceToken?: string | null } | null } | null;
    password?: string;
    settings: { token?: string };
    nostrProfileFormState: NostrProfileFormState;
    nostrProfileAccountId: string | null;
    feishuAppIdDraft: string | null;
    feishuAppSecretDraft: string | null;
  };

const REDACTED_SECRET_MARKERS = new Set(["__OPENCLAW_REDACTED__", "***"]);

function readFeishuConfigSection(host: ChannelsActionHost): Record<string, unknown> | null {
  const channels = host.configForm?.channels;
  if (!channels || typeof channels !== "object" || Array.isArray(channels)) {
    return null;
  }
  const feishu = (channels as Record<string, unknown>).feishu;
  if (!feishu || typeof feishu !== "object" || Array.isArray(feishu)) {
    return null;
  }
  return feishu as Record<string, unknown>;
}

function isRedactedSecret(value: string): boolean {
  return REDACTED_SECRET_MARKERS.has(value);
}

export async function handleWhatsAppStart(host: ChannelsActionHost, force: boolean) {
  await startWhatsAppLogin(host as ChannelsState, force);
  await loadChannels(host as ChannelsState, true);
}

export async function handleWhatsAppWait(host: ChannelsActionHost) {
  await waitWhatsAppLogin(host as ChannelsState);
  await loadChannels(host as ChannelsState, true);
}

export async function handleWhatsAppLogout(host: ChannelsActionHost) {
  await logoutWhatsApp(host as ChannelsState);
  await loadChannels(host as ChannelsState, true);
}

export async function handleWeixinStart(host: ChannelsActionHost, force: boolean) {
  await startWeixinLogin(host as ChannelsState, force);
  await loadChannels(host as ChannelsState, true);
}

export async function handleWeixinWait(host: ChannelsActionHost) {
  await waitWeixinLogin(host as ChannelsState);
  await loadChannels(host as ChannelsState, true);
}

export async function handleWeixinResume(host: ChannelsActionHost) {
  await resumeWeixinChannel(host as ChannelsState);
  await loadChannels(host as ChannelsState, true);
}

export async function handleChannelConfigSave(host: ChannelsActionHost) {
  const saved = await saveConfig(host as ConfigState);
  const saveError = host.lastError;
  if (!saved) {
    await loadConfig(host as ConfigState);
    if (saveError && !host.lastError) {
      host.lastError = saveError;
    }
    return;
  }
  await loadChannels(host as ChannelsState, true);
}

export async function handleChannelConfigReload(host: ChannelsActionHost) {
  await loadConfig(host as ConfigState, { discardPendingChanges: true });
  await loadChannels(host as ChannelsState, true);
}

export async function handleChannelSetEnabled(
  host: ChannelsActionHost,
  channelId: string,
  enabled: boolean,
) {
  await setChannelEnabled(host, channelId, enabled);
}

export async function handleChannelRemove(host: ChannelsActionHost, channelId: string) {
  await removeChannelConfiguration(host, channelId);
  if (channelId === "feishu") {
    host.feishuAppIdDraft = null;
    host.feishuAppSecretDraft = null;
  }
  if (channelId === "openclaw-weixin") {
    host.weixinLoginMessage = null;
    host.weixinLoginQrDataUrl = null;
    host.weixinLoginQrLink = null;
    host.weixinLoginConnected = null;
    host.weixinLoginSessionKey = null;
  }
}

export function handleFeishuAppIdChange(host: ChannelsActionHost, value: string) {
  host.feishuAppIdDraft = value;
}

export function handleFeishuAppSecretChange(host: ChannelsActionHost, value: string) {
  host.feishuAppSecretDraft = value;
}

export async function handleFeishuSaveCredentials(host: ChannelsActionHost) {
  const section = readFeishuConfigSection(host);
  const configuredAppId = typeof section?.appId === "string" ? section.appId : "";
  const configuredSecret = typeof section?.appSecret === "string" ? section.appSecret : "";
  const appId = (host.feishuAppIdDraft ?? configuredAppId).trim();
  let appSecret = host.feishuAppSecretDraft?.trim() ?? "";
  if (!appSecret && configuredSecret && !isRedactedSecret(configuredSecret)) {
    appSecret = configuredSecret;
  }
  if (!appId || !appSecret) {
    host.channelActionMessage = "App ID and App Secret are required.";
    return;
  }
  const saved = await saveFeishuCredentials(host, appId, appSecret);
  if (saved) {
    host.feishuAppIdDraft = null;
    host.feishuAppSecretDraft = null;
  }
}

export async function handleFeishuClearCredentials(host: ChannelsActionHost) {
  const cleared = await clearFeishuCredentials(host);
  if (cleared) {
    host.feishuAppIdDraft = null;
    host.feishuAppSecretDraft = null;
  }
}

function parseValidationErrors(details: unknown): Record<string, string> {
  if (!Array.isArray(details)) {
    return {};
  }
  const errors: Record<string, string> = {};
  for (const entry of details) {
    if (typeof entry !== "string") {
      continue;
    }
    const [rawField, ...rest] = entry.split(":");
    if (!rawField || rest.length === 0) {
      continue;
    }
    const field = rawField.trim();
    const message = rest.join(":").trim();
    if (field && message) {
      errors[field] = message;
    }
  }
  return errors;
}

function resolveNostrAccountId(host: ChannelsActionHost): string {
  const accounts = host.channelsSnapshot?.channelAccounts?.nostr ?? [];
  return accounts[0]?.accountId ?? host.nostrProfileAccountId ?? "default";
}

function buildNostrProfileUrl(accountId: string, suffix = ""): string {
  return `/api/channels/nostr/${encodeURIComponent(accountId)}/profile${suffix}`;
}

function buildGatewayHttpHeaders(host: ChannelsActionHost): Record<string, string> {
  const authorization = resolveControlUiAuthHeader(host);
  return authorization ? { Authorization: authorization } : {};
}

export function handleNostrProfileEdit(
  host: ChannelsActionHost,
  accountId: string,
  profile: NostrProfile | null,
) {
  host.nostrProfileAccountId = accountId;
  host.nostrProfileFormState = createNostrProfileFormState(profile ?? undefined);
}

export function handleNostrProfileCancel(host: ChannelsActionHost) {
  host.nostrProfileFormState = null;
  host.nostrProfileAccountId = null;
}

export function handleNostrProfileFieldChange(
  host: ChannelsActionHost,
  field: keyof NostrProfile,
  value: string,
) {
  const state = host.nostrProfileFormState;
  if (!state) {
    return;
  }
  host.nostrProfileFormState = {
    ...state,
    values: {
      ...state.values,
      [field]: value,
    },
    fieldErrors: {
      ...state.fieldErrors,
      [field]: "",
    },
  };
}

export function handleNostrProfileToggleAdvanced(host: ChannelsActionHost) {
  const state = host.nostrProfileFormState;
  if (!state) {
    return;
  }
  host.nostrProfileFormState = {
    ...state,
    showAdvanced: !state.showAdvanced,
  };
}

export async function handleNostrProfileSave(host: ChannelsActionHost) {
  const state = host.nostrProfileFormState;
  if (!state || state.saving) {
    return;
  }
  const accountId = resolveNostrAccountId(host);

  host.nostrProfileFormState = {
    ...state,
    saving: true,
    error: null,
    success: null,
    fieldErrors: {},
  };

  try {
    const response = await fetch(buildNostrProfileUrl(accountId), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...buildGatewayHttpHeaders(host),
      },
      body: JSON.stringify(state.values),
    });
    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
      details?: unknown;
      persisted?: boolean;
    } | null;

    if (!response.ok || data?.ok === false || !data) {
      const errorMessage = data?.error ?? `Profile update failed (${response.status})`;
      host.nostrProfileFormState = {
        ...state,
        saving: false,
        error: errorMessage,
        success: null,
        fieldErrors: parseValidationErrors(data?.details),
      };
      return;
    }

    if (!data.persisted) {
      host.nostrProfileFormState = {
        ...state,
        saving: false,
        error: "Profile publish failed on all relays.",
        success: null,
      };
      return;
    }

    host.nostrProfileFormState = {
      ...state,
      saving: false,
      error: null,
      success: "Profile published to relays.",
      fieldErrors: {},
      original: { ...state.values },
    };
    await loadChannels(host as ChannelsState, true);
  } catch (err) {
    host.nostrProfileFormState = {
      ...state,
      saving: false,
      error: `Profile update failed: ${String(err)}`,
      success: null,
    };
  }
}

export async function handleNostrProfileImport(host: ChannelsActionHost) {
  const state = host.nostrProfileFormState;
  if (!state || state.importing) {
    return;
  }
  const accountId = resolveNostrAccountId(host);

  host.nostrProfileFormState = {
    ...state,
    importing: true,
    error: null,
    success: null,
  };

  try {
    const response = await fetch(buildNostrProfileUrl(accountId, "/import"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...buildGatewayHttpHeaders(host),
      },
      body: JSON.stringify({ autoMerge: true }),
    });
    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
      imported?: NostrProfile;
      merged?: NostrProfile;
      saved?: boolean;
    } | null;

    if (!response.ok || data?.ok === false || !data) {
      const errorMessage = data?.error ?? `Profile import failed (${response.status})`;
      host.nostrProfileFormState = {
        ...state,
        importing: false,
        error: errorMessage,
        success: null,
      };
      return;
    }

    const merged = data.merged ?? data.imported ?? null;
    const nextValues = merged ? { ...state.values, ...merged } : state.values;
    const showAdvanced = Boolean(
      nextValues.banner || nextValues.website || nextValues.nip05 || nextValues.lud16,
    );

    host.nostrProfileFormState = {
      ...state,
      importing: false,
      values: nextValues,
      error: null,
      success: data.saved
        ? "Profile imported from relays. Review and publish."
        : "Profile imported. Review and publish.",
      showAdvanced,
    };

    if (data.saved) {
      await loadChannels(host, true);
    }
  } catch (err) {
    host.nostrProfileFormState = {
      ...state,
      importing: false,
      error: `Profile import failed: ${String(err)}`,
      success: null,
    };
  }
}
