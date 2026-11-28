import { describe, expect, it } from "vitest";
import { hasDizzinessPattern, normalizeCheckin } from "../lib/checkin";

describe("normalizeCheckin", () => {
  it("coerces string meds_taken and defaults name/urgency", () => {
    const r = normalizeCheckin({ meds_taken: "false", urgency: "weird" });
    expect(r.meds_taken).toBe(false);
    expect(r.elder_name).toBe("Ah Ma");
    expect(r.urgency).toBe("low");
  });
  it("keeps high urgency", () => {
    expect(normalizeCheckin({ urgency: "HIGH", meds_taken: "true" })).toMatchObject({ urgency: "high", meds_taken: true });
  });
});

describe("hasDizzinessPattern", () => {
  it("needs 3 of last 5", () => {
    const d = { symptoms: "slight dizziness" }, n = { symptoms: null };
    expect(hasDizzinessPattern([d, d, d, n, n])).toBe(true);
    expect(hasDizzinessPattern([d, d, n, n, n, d])).toBe(false);
  });
});
