// Control UI tests cover WeChat QR encoding for liteapp login links.
import { describe, expect, it } from "vitest";
import { buildWeixinQrDisplay } from "./weixin-qr.ts";

describe("buildWeixinQrDisplay", () => {
  it("encodes liteapp login links into PNG data URLs", async () => {
    const display = await buildWeixinQrDisplay(
      "https://liteapp.weixin.qq.com/q/example?qrcode=abc&bot_type=3",
    );

    expect(display.imageDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(display.link).toBe("https://liteapp.weixin.qq.com/q/example?qrcode=abc&bot_type=3");
  });

  it("passes through existing image data URLs unchanged", async () => {
    const dataUrl = "data:image/png;base64,abc";
    const display = await buildWeixinQrDisplay(dataUrl);

    expect(display.imageDataUrl).toBe(dataUrl);
    expect(display.link).toBeNull();
  });
});
