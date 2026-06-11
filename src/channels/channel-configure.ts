// Applies validated channel configuration mutations for Control UI actions.
import type { OpenClawConfig } from "../config/types.openclaw.js";

export type ChannelConfigureAction =
  | "setEnabled"
  | "remove"
  | "setFeishuCredentials"
  | "clearFeishuCredentials";

export type ChannelConfigureParams = {
  channel: string;
  action: ChannelConfigureAction;
  enabled?: boolean;
  appId?: string;
  appSecret?: string;
  disablePlugin?: boolean;
};

export type ChannelConfigureResult = {
  channel: string;
  action: ChannelConfigureAction;
  changedPaths: string[];
};

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}

function cloneConfig(config: OpenClawConfig): OpenClawConfig {
  return structuredClone(config);
}

function ensureChannels(config: OpenClawConfig): Record<string, unknown> {
  const channels = asRecord(config.channels);
  config.channels = channels as OpenClawConfig["channels"];
  return channels;
}

function ensurePluginsEntry(config: OpenClawConfig, pluginId: string): Record<string, unknown> {
  const plugins = asRecord(config.plugins);
  config.plugins = plugins as OpenClawConfig["plugins"];
  const entries = asRecord(plugins.entries);
  plugins.entries = entries;
  const entry = asRecord(entries[pluginId]);
  entries[pluginId] = entry;
  return entry;
}

function setChannelEnabled(config: OpenClawConfig, channelId: string, enabled: boolean): string[] {
  const channels = ensureChannels(config);
  const section = asRecord(channels[channelId]);
  channels[channelId] = section;
  section.enabled = enabled;
  const pluginEntry = ensurePluginsEntry(config, channelId);
  pluginEntry.enabled = enabled;
  return [`channels.${channelId}.enabled`, `plugins.entries.${channelId}.enabled`];
}

function removeChannelSection(config: OpenClawConfig, channelId: string, disablePlugin: boolean) {
  const channels = ensureChannels(config);
  delete channels[channelId];
  const changed = [`channels.${channelId}`];
  if (disablePlugin) {
    const pluginEntry = ensurePluginsEntry(config, channelId);
    pluginEntry.enabled = false;
    changed.push(`plugins.entries.${channelId}.enabled`);
  }
  return changed;
}

function setFeishuCredentials(config: OpenClawConfig, appId: string, appSecret: string): string[] {
  const channels = ensureChannels(config);
  const feishu = asRecord(channels.feishu);
  channels.feishu = feishu;
  feishu.enabled = true;
  feishu.appId = appId;
  feishu.appSecret = appSecret;
  if (!feishu.connectionMode) {
    feishu.connectionMode = "websocket";
  }
  if (!feishu.domain) {
    feishu.domain = "feishu";
  }
  const pluginEntry = ensurePluginsEntry(config, "feishu");
  pluginEntry.enabled = true;
  return [
    "channels.feishu.enabled",
    "channels.feishu.appId",
    "channels.feishu.appSecret",
    "channels.feishu.connectionMode",
    "channels.feishu.domain",
    "plugins.entries.feishu.enabled",
  ];
}

function clearFeishuCredentials(config: OpenClawConfig): string[] {
  const channels = ensureChannels(config);
  const feishu = asRecord(channels.feishu);
  channels.feishu = feishu;
  delete feishu.appId;
  delete feishu.appSecret;
  delete feishu.encryptKey;
  delete feishu.verificationToken;
  return [
    "channels.feishu.appId",
    "channels.feishu.appSecret",
    "channels.feishu.encryptKey",
    "channels.feishu.verificationToken",
  ];
}

export function applyChannelConfigure(
  config: OpenClawConfig,
  params: ChannelConfigureParams,
): ChannelConfigureResult {
  const next = cloneConfig(config);
  const channel = params.channel.trim();
  if (!channel) {
    throw new Error("channel is required");
  }

  let changedPaths: string[] = [];
  switch (params.action) {
    case "setEnabled": {
      if (typeof params.enabled !== "boolean") {
        throw new Error("setEnabled requires enabled: boolean");
      }
      changedPaths = setChannelEnabled(next, channel, params.enabled);
      break;
    }
    case "remove": {
      changedPaths = removeChannelSection(next, channel, params.disablePlugin !== false);
      break;
    }
    case "setFeishuCredentials": {
      if (channel !== "feishu") {
        throw new Error("setFeishuCredentials is only supported for feishu");
      }
      const appId = params.appId?.trim() ?? "";
      const appSecret = params.appSecret?.trim() ?? "";
      if (!appId || !appSecret) {
        throw new Error("setFeishuCredentials requires appId and appSecret");
      }
      changedPaths = setFeishuCredentials(next, appId, appSecret);
      break;
    }
    case "clearFeishuCredentials": {
      if (channel !== "feishu") {
        throw new Error("clearFeishuCredentials is only supported for feishu");
      }
      changedPaths = clearFeishuCredentials(next);
      break;
    }
    default:
      throw new Error(`unsupported channel configure action: ${String(params.action)}`);
  }

  Object.assign(config, next);
  return { channel, action: params.action, changedPaths };
}
