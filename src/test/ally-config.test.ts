import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("ALLY browser API configuration", () => {
  it("defaults to the same-origin proxy without reading window", async () => {
    vi.stubEnv("VITE_ALLY_API_BASE_URL", undefined);
    vi.resetModules();
    expect((await import("@/config")).ALLY_API_BASE_URL).toBe("/api/public/ally");
  });
  it("keeps an explicit environment override", async () => {
    vi.stubEnv("VITE_ALLY_API_BASE_URL", "/custom-ally");
    vi.resetModules();
    expect((await import("@/config")).ALLY_API_BASE_URL).toBe("/custom-ally");
  });
  it("keeps explicit empty configuration available for preview mode", async () => {
    vi.stubEnv("VITE_ALLY_API_BASE_URL", "");
    vi.resetModules();
    expect((await import("@/config")).ALLY_API_BASE_URL).toBe("");
  });
});
