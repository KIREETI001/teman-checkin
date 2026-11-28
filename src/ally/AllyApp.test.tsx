import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AllyApp from "./AllyApp";
import { api, isPreview } from "./lib/api";

vi.mock("@/config", () => ({ ALLY_API_BASE_URL: "" }));
vi.mock("./components/VoicePanel", () => ({ default: () => null }));

beforeEach(async () => {
  await api.reset(1);
  window.history.replaceState(null, "", "/handover");
});
afterEach(cleanup);

describe("ALLY handover patient defaults", () => {
  it("saves appointment query defaults without replacing them with the sample", async () => {
    render(<AllyApp patient="Uncle Lim" date="2026-12-02" time="10:45" location="Family Clinic" />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm details" }));
    await waitFor(async () => {
      const appointment = (await api.getState()).appointment;
      expect(appointment?.date).toBe("2026-12-02");
      expect(appointment?.time).toBe("10:45");
      expect(appointment?.location).toBe("Family Clinic");
    });
  });

  it("keeps an existing appointment authoritative over query defaults", async () => {
    await api.confirmAppointment({
      appointmentId: "existing",
      patientLabel: "Ah Ma",
      date: "2026-12-03",
      time: "11:00",
      location: "Existing Clinic",
      timezone: "Asia/Singapore",
    });
    render(<AllyApp patient="Uncle Lim" date="2026-11-30" time="09:30" location="Demo Clinic" />);
    await waitFor(() => expect(screen.getByDisplayValue("Existing Clinic")).toBeTruthy());
    expect(screen.getByDisplayValue("Ah Ma")).toBeTruthy();
    expect(screen.getByDisplayValue("2026-12-03")).toBeTruthy();
    expect(screen.getByDisplayValue("11:00")).toBeTruthy();
  });

  it("saves Uncle Lim from Teman as the default appointment patient", async () => {
    render(<AllyApp patient="Uncle Lim" />);
    fireEvent.click(screen.getByRole("button", { name: "Enter manually" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm details" }));
    await waitFor(async () => {
      expect((await api.getState()).appointment?.patientLabel).toBe("Uncle Lim");
    });
    expect((await api.getState()).appointment?.confirmedAt).toBeTruthy();
  });

  it("keeps Mum as the default when no patient is supplied", async () => {
    render(<AllyApp />);
    fireEvent.click(screen.getByRole("button", { name: "Enter manually" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm details" }));
    await waitFor(async () => {
      expect((await api.getState()).appointment?.patientLabel).toBe("Mum");
    });
  });

  it("keeps preview local and does not send a real request", async () => {
    expect(isPreview).toBe(true);
    expect((await api.getState()).mode).toBe("preview");
    await expect(api.confirmRequest("preview-request", 1)).rejects.toThrow("Preview only");
  });
});
