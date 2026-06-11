import { describe, expect, it } from "vitest";
import { applyChannelConfigure } from "./channel-configure.js";

describe("applyChannelConfigure", () => {
  it("sets feishu credentials and enables plugin", () => {
    const config = {} as Parameters<typeof applyChannelConfigure>[0];
    const result = applyChannelConfigure(config, {
      channel: "feishu",
      action: "setFeishuCredentials",
      appId: "cli_test",
      appSecret: "secret",
    });
    expect(result.changedPaths).toContain("channels.feishu.appId");
    expect(config.channels?.feishu).toMatchObject({
      enabled: true,
      appId: "cli_test",
      appSecret: "secret",
      connectionMode: "websocket",
      domain: "feishu",
    });
    expect(config.plugins?.entries?.feishu).toMatchObject({ enabled: true });
  });

  it("disables a channel and plugin entry", () => {
    const config = {
      channels: { feishu: { enabled: true, appId: "cli_test" } },
      plugins: { entries: { feishu: { enabled: true } } },
    } as Parameters<typeof applyChannelConfigure>[0];
    applyChannelConfigure(config, {
      channel: "feishu",
      action: "setEnabled",
      enabled: false,
    });
    expect(config.channels?.feishu?.enabled).toBe(false);
    expect(config.plugins?.entries?.feishu?.enabled).toBe(false);
  });

  it("removes channel config and disables plugin by default", () => {
    const config = {
      channels: { feishu: { enabled: true, appId: "cli_test" } },
      plugins: { entries: { feishu: { enabled: true } } },
    } as Parameters<typeof applyChannelConfigure>[0];
    applyChannelConfigure(config, {
      channel: "feishu",
      action: "remove",
    });
    expect(config.channels?.feishu).toBeUndefined();
    expect(config.plugins?.entries?.feishu?.enabled).toBe(false);
  });

  it("clears feishu credentials", () => {
    const config = {
      channels: {
        feishu: {
          appId: "cli_test",
          appSecret: "secret",
          verificationToken: "token",
        },
      },
    } as Parameters<typeof applyChannelConfigure>[0];
    applyChannelConfigure(config, {
      channel: "feishu",
      action: "clearFeishuCredentials",
    });
    expect(config.channels?.feishu?.appId).toBeUndefined();
    expect(config.channels?.feishu?.appSecret).toBeUndefined();
  });
});
