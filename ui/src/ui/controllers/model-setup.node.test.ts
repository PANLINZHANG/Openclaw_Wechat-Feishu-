// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  QWEN3_CUSTOM_PROVIDER_ID,
  UI_CUSTOM_PROVIDER_PREFIX,
  buildCustomModelRef,
  buildModelSetupPreset,
  createCustomModelEntryId,
  normalizeModelSetupBaseUrl,
  readCustomModelEntries,
  readModelSetupFields,
  validateCustomModelEntries,
  validateModelSetupFields,
} from "./model-setup.ts";

describe("model-setup", () => {
  it("builds a merge preset for a single custom provider", () => {
    const entries = [
      {
        id: QWEN3_CUSTOM_PROVIDER_ID,
        providerId: QWEN3_CUSTOM_PROVIDER_ID,
        modelName: "qwen3.5-plus",
        baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1/",
        apiKey: "sk-test",
      },
    ];
    const preset = buildModelSetupPreset(entries, { defaultEntryId: QWEN3_CUSTOM_PROVIDER_ID });

    const providers = (preset.models as Record<string, unknown>).providers as Record<
      string,
      unknown
    >;
    const provider = providers[QWEN3_CUSTOM_PROVIDER_ID] as Record<string, unknown>;
    expect(provider.baseUrl).toBe("https://dashscope.aliyuncs.com/compatible-mode/v1");
    expect(provider.api).toBe("openai-completions");
    expect(provider.apiKey).toBe("sk-test");

    const defaults = (preset.agents as Record<string, unknown>).defaults as Record<string, unknown>;
    const model = defaults.model as Record<string, unknown>;
    expect(model.primary).toBe(`${QWEN3_CUSTOM_PROVIDER_ID}/qwen3.5-plus`);
    const allowlist = defaults.models as Record<string, unknown>;
    expect(allowlist[`${QWEN3_CUSTOM_PROVIDER_ID}/qwen3.5-plus`]).toEqual({});
  });

  it("builds multiple providers and allowlist entries", () => {
    const preset = buildModelSetupPreset(
      [
        {
          id: "flash",
          modelName: "qwen3-vl-flash",
          baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
          apiKey: "key-a",
        },
        {
          id: "local",
          modelName: "gpt-4o-mini",
          baseUrl: "http://127.0.0.1:8000/v1",
          apiKey: "key-b",
        },
      ],
      { defaultEntryId: "local" },
    );

    const providers = (preset.models as Record<string, unknown>).providers as Record<
      string,
      unknown
    >;
    expect(providers[`${UI_CUSTOM_PROVIDER_PREFIX}flash`]).toBeTruthy();
    expect(providers[`${UI_CUSTOM_PROVIDER_PREFIX}local`]).toBeTruthy();

    const defaults = (preset.agents as Record<string, unknown>).defaults as Record<string, unknown>;
    expect(defaults.model).toEqual({ primary: `${UI_CUSTOM_PROVIDER_PREFIX}local/gpt-4o-mini` });
    const allowlist = defaults.models as Record<string, unknown>;
    expect(allowlist[`${UI_CUSTOM_PROVIDER_PREFIX}flash/qwen3-vl-flash`]).toEqual({});
    expect(allowlist[`${UI_CUSTOM_PROVIDER_PREFIX}local/gpt-4o-mini`]).toEqual({});
  });

  it("removes stale ui-managed providers on save", () => {
    const existing = buildModelSetupPreset([
      {
        id: "old",
        modelName: "old-model",
        baseUrl: "https://example.com/v1",
        apiKey: "",
      },
    ]);
    const preset = buildModelSetupPreset(
      [
        {
          id: "new",
          modelName: "new-model",
          baseUrl: "https://example.com/v2",
          apiKey: "",
        },
      ],
      { existingConfig: existing },
    );
    const providers = (preset.models as Record<string, unknown>).providers as Record<
      string,
      unknown
    >;
    expect(providers[`${UI_CUSTOM_PROVIDER_PREFIX}old`]).toBeNull();
    expect(providers[`${UI_CUSTOM_PROVIDER_PREFIX}new`]).toBeTruthy();
  });

  it("reads saved provider config back into entries", () => {
    const config = buildModelSetupPreset([
      {
        id: QWEN3_CUSTOM_PROVIDER_ID,
        providerId: QWEN3_CUSTOM_PROVIDER_ID,
        modelName: "qwen3-max",
        baseUrl: "http://127.0.0.1:8000/v1",
        apiKey: "",
      },
    ]);
    expect(readCustomModelEntries(config)).toEqual([
      {
        id: QWEN3_CUSTOM_PROVIDER_ID,
        providerId: QWEN3_CUSTOM_PROVIDER_ID,
        modelName: "qwen3-max",
        baseUrl: "http://127.0.0.1:8000/v1",
        apiKey: "",
      },
    ]);
    expect(readModelSetupFields(config)).toEqual({
      modelName: "qwen3-max",
      baseUrl: "http://127.0.0.1:8000/v1",
      apiKey: "",
    });
  });

  it("validates required fields", () => {
    expect(
      validateModelSetupFields({ modelName: "", baseUrl: "https://example.com/v1", apiKey: "" }),
    ).toBe("Model name is required.");
    expect(validateModelSetupFields({ modelName: "qwen3", baseUrl: "", apiKey: "" })).toBe(
      "Base URL is required.",
    );
    expect(validateModelSetupFields({ modelName: "qwen3", baseUrl: "not-a-url", apiKey: "" })).toBe(
      "Base URL must be a valid URL.",
    );
    expect(validateCustomModelEntries([])).toBe("Add at least one model.");
  });

  it("strips trailing slashes from baseUrl", () => {
    expect(normalizeModelSetupBaseUrl("https://example.com/v1/")).toBe("https://example.com/v1");
  });

  it("creates unique entry ids", () => {
    const seen = new Set<string>(["flash"]);
    expect(createCustomModelEntryId("flash", seen)).toBe("flash-2");
    expect(
      buildCustomModelRef({
        id: "flash",
        modelName: "qwen3-vl-flash",
        baseUrl: "https://example.com/v1",
        apiKey: "",
      }),
    ).toBe(`${UI_CUSTOM_PROVIDER_PREFIX}flash/qwen3-vl-flash`);
  });
});
