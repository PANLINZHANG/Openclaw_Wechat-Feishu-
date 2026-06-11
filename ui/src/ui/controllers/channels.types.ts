// Control UI type declarations define channels contracts.
import type { GatewayBrowserClient } from "../gateway.ts";
import type { ChannelsStatusSnapshot } from "../types.ts";

export type ChannelsState = {
  client: GatewayBrowserClient | null;
  connected: boolean;
  channelsLoading: boolean;
  channelsLoadingProbe?: boolean | null;
  channelsRefreshSeq?: number;
  channelsSnapshot: ChannelsStatusSnapshot | null;
  channelsError: string | null;
  channelsLastSuccess: number | null;
  whatsappLoginMessage: string | null;
  whatsappLoginQrDataUrl: string | null;
  whatsappLoginConnected: boolean | null;
  whatsappBusy: boolean;
  weixinLoginMessage: string | null;
  weixinLoginQrDataUrl: string | null;
  weixinLoginQrLink: string | null;
  weixinLoginConnected: boolean | null;
  weixinLoginSessionKey: string | null;
  weixinBusy: boolean;
};
