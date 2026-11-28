import { describe, expect, it } from "vitest";
import { singaporeTime, singaporeAppointmentDate } from "@/lib/appointment-display";

describe("Singapore appointment display", () => {
  it("converts UTC support windows to Singapore local time", () => {
    expect(singaporeTime("2026-11-30T01:00:00+00:00")).toBe("9:00am");
    expect(singaporeTime("2026-11-30T03:00:00+00:00")).toBe("11:00am");
  });
  it("preserves Singapore-offset support windows", () => {
    expect(singaporeTime("2026-11-30T09:00:00+08:00")).toBe("9:00am");
    expect(singaporeTime("2026-11-30T11:00:00+08:00")).toBe("11:00am");
  });
  it("formats appointment dates and plain local times", () => {
    expect(singaporeAppointmentDate("2026-11-30")).toBe("Mon 30 Nov");
    expect(singaporeTime("09:30")).toBe("9:30am");
  });
});
