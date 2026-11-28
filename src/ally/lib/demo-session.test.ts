import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALLY_API_BASE_URL } from "@/config";
import { bootstrapFromLocation, getSession } from "./demo-session";
import { api } from "./api";

beforeEach(() => {
  sessionStorage.clear();
  window.history.replaceState(null, "", "/handover");
});
afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("ALLY external private session", () => {
  it("bootstraps #demo exactly once, removes the hash and preserves patient and reason", async () => {
    window.history.replaceState(
      null,
      "",
      "/handover?patient=Uncle%20Lim&reason=GP%20visit#demo=test-bootstrap",
    );
    const session = {
      sessionToken: "test-session",
      expiresAt: new Date(Date.now() + 60000).toISOString(),
      generation: 1,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(session), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await bootstrapFromLocation();
    expect(fetchMock).toHaveBeenCalledWith(
      `${ALLY_API_BASE_URL}/demo/session`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ bootstrapToken: "test-bootstrap" }),
        cache: "no-store",
      }),
    );
    expect(window.location.hash).toBe("");
    expect(new URLSearchParams(window.location.search).get("patient")).toBe("Uncle Lim");
    expect(new URLSearchParams(window.location.search).get("reason")).toBe("GP visit");
    expect(getSession()?.generation).toBe(1);
    await bootstrapFromLocation();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses the separate ALLY API and its session for reads", async () => {
    sessionStorage.setItem(
      "ally-demo-session-v1",
      JSON.stringify({
        sessionToken: "test-session",
        expiresAt: new Date(Date.now() + 60000).toISOString(),
        generation: 1,
      }),
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ generation: 1, mode: "live" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    expect((await api.getState()).mode).toBe("live");
    expect(fetchMock).toHaveBeenCalledWith(
      `${ALLY_API_BASE_URL}/state`,
      expect.objectContaining({ method: "GET", headers: { "X-Demo-Session": "test-session" } }),
    );
  });
});
