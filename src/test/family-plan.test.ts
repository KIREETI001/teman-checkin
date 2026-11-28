import { describe, expect, it } from "vitest";
import {
  DEMO_APPOINTMENT,
  familyPlanSummary,
  calendarSummary,
  handoverSearch,
} from "@/lib/family-plan";
import type { AllyState } from "@/ally/contracts";

const state: AllyState = {
  generation: 1,
  expiresAt: "",
  mode: "live",
  transportStatus: "unassigned",
  recipients: [],
  appointment: {
    id: "a",
    date: "2026-11-30",
    time: "09:30",
    location: "Demo Clinic",
    patientLabel: "Uncle Lim",
    timezone: "Asia/Singapore",
    confirmedAt: "2026-11-28",
    sourceExcerpts: [],
  },
  request: {
    requestId: "r",
    requestVersion: 1,
    recipient: { id: "ben", label: "Ben" },
    responsibility: "accompaniment",
    supportStart: "",
    supportEnd: "",
    timezone: "Asia/Singapore",
    location: "Demo Clinic",
    readbackText: "",
    requiresConfirmation: false,
    requestStatus: "sent",
    telegramStatus: "sent",
    calendarStatus: "pending",
    calendarEventUrl: null,
    errorMessage: null,
  },
};
describe("Family plan return summary", () => {
  it("shows no plan without an ALLY session state", () => {
    expect(familyPlanSummary(null)).toBe("No plan yet");
  });
  it("shows waiting for Ben after sending", () => {
    expect(familyPlanSummary(state)).toBe("Waiting for Ben…");
  });
  it("reads accepted appointment details and calendar independently", () => {
    if (!state.request) throw new Error("Missing fixture request");
    expect(
      familyPlanSummary({ ...state, request: { ...state.request, requestStatus: "accepted" } }),
    ).toBe("✅ Ben accepted — Mon 30 Nov, 9:30am · Demo Clinic");
    expect(calendarSummary(state)).toBe("Calendar: pending");
  });
  it("shows Ben declined", () => {
    if (!state.request) throw new Error("Missing fixture request");
    expect(
      familyPlanSummary({ ...state, request: { ...state.request, requestStatus: "declined" } }),
    ).toBe("Ben declined");
  });
  it("passes the requested demo appointment defaults", () => {
    expect(DEMO_APPOINTMENT).toEqual({
      date: "2026-11-30",
      time: "09:30",
      location: "Demo Clinic",
    });
    expect(handoverSearch({ patient: "Uncle Lim", ...DEMO_APPOINTMENT })).toEqual({
      patient: "Uncle Lim",
      ...DEMO_APPOINTMENT,
    });
  });
});
