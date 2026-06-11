// Control UI controller manages channels gateway state.
import type { ChannelsStatusSnapshot } from "../types.ts";
import type { ChannelsState } from "./channels.types.ts";
import {
  formatMissingOperatorReadScopeMessage,
  isMissingOperatorReadScopeError,
} from "./scope-errors.ts";
import { buildWeixinQrDisplay } from "./weixin-qr.ts";

export type { ChannelsState };

type LoadChannelsOptions = {
  softTimeoutMs?: number;
};

function delay(ms: number): Promise<"timeout"> {
  return new Promise((resolve) => {
    setTimeout(() => resolve("timeout"), ms);
  });
}

export async function loadChannels(
  state: ChannelsState,
  probe: boolean,
  options: LoadChannelsOptions = {},
) {
  if (!state.client || !state.connected) {
    return;
  }
  if (state.channelsLoading && (!state.channelsLoadingProbe || probe)) {
    return;
  }
  const refreshSeq = (state.channelsRefreshSeq ?? 0) + 1;
  state.channelsRefreshSeq = refreshSeq;
  state.channelsLoading = true;
  state.channelsLoadingProbe = probe;
  state.channelsError = null;
  const refresh = (async () => {
    try {
      const res = await state.client!.request<ChannelsStatusSnapshot | null>("channels.status", {
        probe,
        timeoutMs: 8000,
      });
      if (state.channelsRefreshSeq !== refreshSeq) {
        return;
      }
      state.channelsSnapshot = res;
      state.channelsLastSuccess = Date.now();
    } catch (err) {
      if (state.channelsRefreshSeq !== refreshSeq) {
        return;
      }
      if (isMissingOperatorReadScopeError(err)) {
        state.channelsSnapshot = null;
        state.channelsError = formatMissingOperatorReadScopeMessage("channel status");
      } else {
        state.channelsError = String(err);
      }
    } finally {
      if (state.channelsRefreshSeq === refreshSeq) {
        state.channelsLoading = false;
        state.channelsLoadingProbe = null;
      }
    }
  })();

  const softTimeoutMs = options.softTimeoutMs;
  if (typeof softTimeoutMs === "number" && softTimeoutMs > 0) {
    const outcome = await Promise.race([refresh.then(() => "done" as const), delay(softTimeoutMs)]);
    if (outcome === "timeout") {
      return;
    }
    return;
  }
  await refresh;
}

export async function startWhatsAppLogin(state: ChannelsState, force: boolean) {
  if (!state.client || !state.connected || state.whatsappBusy) {
    return;
  }
  state.whatsappBusy = true;
  try {
    const res = await state.client.request<{
      message?: string;
      qrDataUrl?: string;
      connected?: boolean;
    }>("web.login.start", {
      force,
      timeoutMs: 30000,
    });
    state.whatsappLoginMessage = res.message ?? null;
    state.whatsappLoginQrDataUrl = res.qrDataUrl ?? null;
    state.whatsappLoginConnected = typeof res.connected === "boolean" ? res.connected : null;
  } catch (err) {
    state.whatsappLoginMessage = String(err);
    state.whatsappLoginQrDataUrl = null;
    state.whatsappLoginConnected = null;
  } finally {
    state.whatsappBusy = false;
  }
}

export async function waitWhatsAppLogin(state: ChannelsState) {
  if (!state.client || !state.connected || state.whatsappBusy) {
    return;
  }
  state.whatsappBusy = true;
  try {
    const res = await state.client.request<{
      message?: string;
      connected?: boolean;
      qrDataUrl?: string;
    }>("web.login.wait", {
      timeoutMs: 120000,
      currentQrDataUrl: state.whatsappLoginQrDataUrl ?? undefined,
    });
    state.whatsappLoginMessage = res.message ?? null;
    state.whatsappLoginConnected = res.connected ?? null;
    if (res.qrDataUrl) {
      state.whatsappLoginQrDataUrl = res.qrDataUrl;
    } else if (res.connected) {
      state.whatsappLoginQrDataUrl = null;
    }
  } catch (err) {
    state.whatsappLoginMessage = String(err);
    state.whatsappLoginConnected = null;
  } finally {
    state.whatsappBusy = false;
  }
}

export async function logoutWhatsApp(state: ChannelsState) {
  if (!state.client || !state.connected || state.whatsappBusy) {
    return;
  }
  state.whatsappBusy = true;
  try {
    await state.client.request("channels.logout", { channel: "whatsapp" });
    state.whatsappLoginMessage = "Logged out.";
    state.whatsappLoginQrDataUrl = null;
    state.whatsappLoginConnected = null;
  } catch (err) {
    state.whatsappLoginMessage = String(err);
  } finally {
    state.whatsappBusy = false;
  }
}

const WEIXIN_CHANNEL_ID = "openclaw-weixin";

function isPngQrDataUrl(value: string | null | undefined): value is string {
  return typeof value === "string" && value.startsWith("data:image/png;base64,");
}

async function applyWeixinQrPayload(state: ChannelsState, rawQr: string | undefined) {
  if (!rawQr?.trim()) {
    state.weixinLoginQrDataUrl = null;
    state.weixinLoginQrLink = null;
    return;
  }
  const display = await buildWeixinQrDisplay(rawQr);
  state.weixinLoginQrDataUrl = display.imageDataUrl;
  state.weixinLoginQrLink = display.link;
}

export async function startWeixinLogin(state: ChannelsState, force: boolean) {
  if (!state.client || !state.connected || state.weixinBusy) {
    return;
  }
  state.weixinBusy = true;
  try {
    const res = await state.client.request<{
      message?: string;
      qrDataUrl?: string;
      connected?: boolean;
      sessionKey?: string;
    }>("web.login.start", {
      channel: WEIXIN_CHANNEL_ID,
      force,
      timeoutMs: 30000,
    });
    state.weixinLoginMessage = res.message ?? null;
    await applyWeixinQrPayload(state, res.qrDataUrl);
    state.weixinLoginConnected = typeof res.connected === "boolean" ? res.connected : null;
    if (typeof res.sessionKey === "string" && res.sessionKey.trim()) {
      state.weixinLoginSessionKey = res.sessionKey.trim();
    }
  } catch (err) {
    state.weixinLoginMessage = String(err);
    state.weixinLoginQrDataUrl = null;
    state.weixinLoginQrLink = null;
    state.weixinLoginConnected = null;
  } finally {
    state.weixinBusy = false;
  }
}

export async function resumeWeixinChannel(state: ChannelsState, accountId?: string) {
  if (!state.client || !state.connected || state.weixinBusy) {
    return;
  }
  state.weixinBusy = true;
  try {
    const resolvedAccountId =
      accountId?.trim() ||
      state.channelsSnapshot?.channelAccounts?.[WEIXIN_CHANNEL_ID]?.[0]?.accountId;
    await state.client.request("channels.start", {
      channel: WEIXIN_CHANNEL_ID,
      ...(resolvedAccountId ? { accountId: resolvedAccountId } : {}),
    });
    state.weixinLoginMessage = "WeChat channel resumed.";
  } catch (err) {
    state.weixinLoginMessage = String(err);
  } finally {
    state.weixinBusy = false;
  }
}

export async function waitWeixinLogin(state: ChannelsState) {
  if (!state.client || !state.connected || state.weixinBusy) {
    return;
  }
  state.weixinBusy = true;
  try {
    const res = await state.client.request<{
      message?: string;
      connected?: boolean;
      qrDataUrl?: string;
      accountId?: string;
    }>("web.login.wait", {
      channel: WEIXIN_CHANNEL_ID,
      timeoutMs: 120000,
      accountId: state.weixinLoginSessionKey ?? undefined,
      currentQrDataUrl: isPngQrDataUrl(state.weixinLoginQrDataUrl)
        ? state.weixinLoginQrDataUrl
        : undefined,
    });
    state.weixinLoginMessage = res.message ?? null;
    state.weixinLoginConnected = res.connected ?? null;
    if (res.qrDataUrl) {
      await applyWeixinQrPayload(state, res.qrDataUrl);
    } else if (res.connected) {
      state.weixinLoginQrDataUrl = null;
      state.weixinLoginQrLink = null;
      state.weixinLoginSessionKey = null;
    }
  } catch (err) {
    state.weixinLoginMessage = String(err);
    state.weixinLoginConnected = null;
  } finally {
    state.weixinBusy = false;
  }
}
