import { loadChannels, type ChannelsState } from "./channels.ts";
// Control UI controller applies channel configuration mutations via Gateway RPC.
import { loadConfig, type ConfigState } from "./config.ts";

type ChannelConfigureAction =
  | "setEnabled"
  | "remove"
  | "setFeishuCredentials"
  | "clearFeishuCredentials";

export type ChannelConfigureRequest = {
  channel: string;
  action: ChannelConfigureAction;
  enabled?: boolean;
  appId?: string;
  appSecret?: string;
  disablePlugin?: boolean;
};

export type ChannelsManagementState = ChannelsState &
  ConfigState & {
    channelActionBusy?: boolean;
    channelActionMessage?: string | null;
  };

async function invokeChannelConfigure(
  state: ChannelsManagementState,
  request: ChannelConfigureRequest,
): Promise<boolean> {
  if (!state.client || !state.connected) {
    state.channelActionMessage = "Gateway not connected.";
    return false;
  }
  const baseHash = state.configDraftBaseHash ?? state.configSnapshot?.hash;
  if (!baseHash) {
    state.channelActionMessage = "Config hash missing; reload config and retry.";
    return false;
  }
  state.channelActionBusy = true;
  state.channelActionMessage = null;
  try {
    await state.client.request("channels.configure", {
      ...request,
      baseHash,
    });
    state.configFormDirty = false;
    state.configDraftBaseHash = null;
    await loadConfig(state);
    await loadChannels(state, true);
    state.channelActionMessage = null;
    return true;
  } catch (err) {
    state.channelActionMessage = String(err);
    await loadConfig(state);
    return false;
  } finally {
    state.channelActionBusy = false;
  }
}

export async function setChannelEnabled(
  state: ChannelsManagementState,
  channelId: string,
  enabled: boolean,
) {
  await invokeChannelConfigure(state, {
    channel: channelId,
    action: "setEnabled",
    enabled,
  });
}

export async function removeChannelConfiguration(
  state: ChannelsManagementState,
  channelId: string,
) {
  await invokeChannelConfigure(state, {
    channel: channelId,
    action: "remove",
    disablePlugin: true,
  });
}

export async function saveFeishuCredentials(
  state: ChannelsManagementState,
  appId: string,
  appSecret: string,
) {
  await invokeChannelConfigure(state, {
    channel: "feishu",
    action: "setFeishuCredentials",
    appId,
    appSecret,
  });
}

export async function clearFeishuCredentials(state: ChannelsManagementState) {
  await invokeChannelConfigure(state, {
    channel: "feishu",
    action: "clearFeishuCredentials",
  });
}
