import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/public/log-checkin";

const db = vi.hoisted(() => ({
  insert: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  order: vi.fn(),
  limit: vi.fn(),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => db } }));
const handlers = Route.options.server?.handlers as {
  POST: (context: { request: Request }) => Promise<Response>;
};
const fetchMock = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "dummy-test-token");
  vi.stubEnv("TELEGRAM_CHAT_ID", "111, 222");
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.insert.mockResolvedValue({ error: null });
  db.select.mockReturnValue(db);
  db.eq.mockReturnValue(db);
  db.order.mockReturnValue(db);
  db.limit.mockResolvedValue({ data: [], error: null });
  fetchMock.mockImplementation(async () => Response.json({ ok: true }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
async function post(urgency: string) {
  const response = await handlers.POST({
    request: new Request("https://teman.test/api/public/log-checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        elder_name: "Uncle Lim",
        urgency,
        symptoms: "dizziness",
        summary_en: "Feeling dizzy.",
      }),
    }),
  });
  return { status: response.status, body: await response.json() };
}
const texts = () =>
  fetchMock.mock.calls.map(
    (call) => JSON.parse(call[1].body) as { chat_id: string; text: string; parse_mode?: string },
  );
describe("Check-in Telegram alerts", () => {
  it("sends high alerts to each comma-separated chat with the exact plain message", async () => {
    expect((await post("high")).body.alert_sent).toBe(true);
    expect(texts()).toEqual(
      ["111", "222"].map((chat_id) => ({
        chat_id,
        text: "🚨 Teman alert — Uncle Lim: Feeling dizzy.\nOpen Teman: https://teman-checkin.lovable.app/",
      })),
    );
  });
  it("sends med alerts without a trend suffix below three dizzy check-ins", async () => {
    db.limit.mockResolvedValue({
      data: [{ symptoms: "dizz" }, { symptoms: "dizz" }, { symptoms: null }],
      error: null,
    });
    expect((await post("med")).body.alert_sent).toBe(true);
    expect(texts()[0]?.text).toBe("⚠️ Teman — Uncle Lim: Feeling dizzy.");
  });
  it("adds the GP suffix for three dizzy check-ins in that elder's latest five", async () => {
    db.limit.mockResolvedValue({
      data: [
        { symptoms: "dizz" },
        { symptoms: "Dizziness" },
        { symptoms: "dizzy" },
        { symptoms: null },
        { symptoms: null },
      ],
      error: null,
    });
    await post("med");
    expect(db.eq).toHaveBeenCalledWith("elder_name", "Uncle Lim");
    expect(db.order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(db.limit).toHaveBeenCalledWith(5);
    expect(texts()[0]?.text).toBe(
      "⚠️ Teman — Uncle Lim: Feeling dizzy.\nThis is the 3rd day in a row. Consider a GP visit: https://teman-checkin.lovable.app/",
    );
  });
  it("does not send low urgency alerts", async () => {
    expect((await post("low")).body.alert_sent).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("keeps the check-in successful with missing secrets", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    expect(await post("med")).toMatchObject({ status: 200, body: { ok: true, alert_sent: false } });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });
  it("continues after one failed send and reports any successful send", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network failure"));
    expect((await post("high")).body.alert_sent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(console.error).toHaveBeenCalled();
  });
  it("does not report alert sent when Telegram returns ok false", async () => {
    fetchMock.mockImplementation(async () => Response.json({ ok: false }));
    expect(await post("high")).toMatchObject({
      status: 200,
      body: { ok: true, alert_sent: false },
    });
  });
  it("still sends the basic med alert when the trend query fails", async () => {
    db.limit.mockRejectedValue(new Error("query failure"));
    expect((await post("med")).body.alert_sent).toBe(true);
    expect(texts()[0]?.text).toBe("⚠️ Teman — Uncle Lim: Feeling dizzy.");
  });
});
