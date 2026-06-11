// Encodes WeChat liteapp login links into displayable QR images for Control UI.
import QRCode from "qrcode";

export type WeixinQrDisplay = {
  imageDataUrl: string;
  link: string | null;
};

function isHttpUrl(value: string): boolean {
  return value.startsWith("http://") || value.startsWith("https://");
}

/** Builds a PNG data URL QR from gateway payloads (liteapp link or existing data URL). */
export async function buildWeixinQrDisplay(raw: string): Promise<WeixinQrDisplay> {
  const trimmed = raw.trim();
  if (trimmed.startsWith("data:image/")) {
    return { imageDataUrl: trimmed, link: null };
  }
  const imageDataUrl = await QRCode.toDataURL(trimmed, {
    margin: 1,
    width: 280,
    errorCorrectionLevel: "M",
  });
  return {
    imageDataUrl,
    link: isHttpUrl(trimmed) ? trimmed : null,
  };
}
