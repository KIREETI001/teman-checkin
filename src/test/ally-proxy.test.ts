import { afterEach, describe, expect, it, vi } from "vitest";
import { forwardAllyRequest } from "@/lib/ally-proxy.server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Same-origin ALLY proxy", () => {
  it("forwards GET path and query with only the two allowed headers", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response('{"ok":true}', {
          status: 200,
          headers: { "Content-Type": "application/json", "Set-Cookie": "private=value" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const response = await forwardAllyRequest(
      new Request("https://teman.test/api/public/ally/health?probe=1", {
        headers: {
          "X-Demo-Session": "dummy",
          Cookie: "private=value",
          Origin: "https://other.test",
          Authorization: "discard",
        },
      }),
    );
    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe(
      "https://dlulgizhsfebyatnwfim.supabase.co/functions/v1/ally-api/health?probe=1",
    );
    expect(options.method).toBe("GET");
    expect([...options.headers.entries()]).toEqual([["x-demo-session", "dummy"]]);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('{"ok":true}');
    expect(response.headers.get("Content-Type")).toBe("application/json");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it("preserves raw multipart bytes and the original boundary", async () => {
    const bytes = new Uint8Array([45, 45, 98, 0, 255, 13, 10]);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response("rejected", { status: 422, headers: { "Content-Type": "text/plain" } }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const response = await forwardAllyRequest(
      new Request("https://teman.test/api/public/ally/appointments/extract", {
        method: "POST",
        headers: { "Content-Type": "multipart/form-data; boundary=original-boundary" },
        body: bytes,
      }),
    );
    const [, options] = fetchMock.mock.calls[0] ?? [];
    expect(options.method).toBe("POST");
    expect(options.headers.get("Content-Type")).toBe(
      "multipart/form-data; boundary=original-boundary",
    );
    expect(new Uint8Array(options.body)).toEqual(bytes);
    expect(response.status).toBe(422);
    expect(await response.text()).toBe("rejected");
  });

  it("preserves JSON POST bytes and upstream 4xx errors", async () => {
    const body = '{ "bootstrapToken": "dummy" }';
    const error = '{"error":{"code":"INVALID_TOKEN","message":"Invalid token","retryable":false}}';
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(error, { status: 401, headers: { "Content-Type": "application/json" } }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const response = await forwardAllyRequest(
      new Request("https://teman.test/api/public/ally/demo/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      }),
    );
    const [, options] = fetchMock.mock.calls[0] ?? [];
    expect(new TextDecoder().decode(options.body)).toBe(body);
    expect(response.status).toBe(401);
    expect(await response.text()).toBe(error);
  });

  it("forwards OPTIONS and preserves an empty 204 response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await forwardAllyRequest(
      new Request("https://teman.test/api/public/ally/demo/session", { method: "OPTIONS" }),
    );
    expect(fetchMock.mock.calls[0]?.[1].method).toBe("OPTIONS");
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  it("aborts at exactly 30 seconds with a retryable 504 ALLY error", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetchMock);
    const pending = forwardAllyRequest(new Request("https://teman.test/api/public/ally/health"));
    await vi.advanceTimersByTimeAsync(29_999);
    expect(fetchMock.mock.calls[0]?.[1].signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const response = await pending;
    expect(fetchMock.mock.calls[0]?.[1].signal.aborted).toBe(true);
    expect(response.status).toBe(504);
    expect(await response.json()).toEqual({
      error: {
        code: "UPSTREAM_TIMEOUT",
        message: "Family-plan service took too long. Please try again.",
        retryable: true,
      },
    });
  });
});
