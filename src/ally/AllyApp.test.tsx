import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AllyApp from "./AllyApp";
import { api, isPreview } from "./lib/api";

vi.mock("@/config", () => ({ ALLY_API_BASE_URL: "" }));
vi.mock("./components/VoicePanel", () => ({ default: () => null }));

beforeEach(async () => {
  await api.reset(1);
  window.history.replaceState(null, "", "/handover");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ALLY handover patient defaults", () => {
  it("restores query defaults after a blank live draft loads, manual reopening and replacement", async () => {
    const liveState = {
      ...(await api.getState()),
      mode: "live" as const,
      appointment: {
        id: "live-draft",
        patientLabel: "Uncle Lim",
        date: "",
        time: "",
        location: "",
        timezone: "Asia/Singapore" as const,
        confirmedAt: null,
        sourceExcerpts: [],
      },
    };
    vi.spyOn(api, "getState").mockResolvedValue(liveState);
    render(<AllyApp patient="Uncle Lim" date="2026-11-30" time="09:30" location="Demo Clinic" />);
    await waitFor(() => expect(screen.getByDisplayValue("2026-11-30")).toBeTruthy());
    expect(screen.getByDisplayValue("09:30")).toBeTruthy();
    expect(screen.getByDisplayValue("Demo Clinic")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Replace" }));
    expect(screen.getByDisplayValue("2026-11-30")).toBeTruthy();
    expect(screen.getByDisplayValue("09:30")).toBeTruthy();
    expect(screen.getByDisplayValue("Demo Clinic")).toBeTruthy();

    vi.spyOn(api, "extractAppointment").mockResolvedValue({
      ...liveState.appointment,
      id: "replacement",
    });
    const upload = document.querySelector('input[type="file"]');
    if (!(upload instanceof HTMLInputElement)) throw new Error("Missing image upload input");
    fireEvent.change(upload, {
      target: { files: [new File(["image"], "replacement.png", { type: "image/png" })] },
    });
    await waitFor(() => expect(api.extractAppointment).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByDisplayValue("Demo Clinic")).toBeTruthy());
    expect(screen.getByDisplayValue("2026-11-30")).toBeTruthy();
    expect(screen.getByDisplayValue("09:30")).toBeTruthy();
  });

  it("fills missing fields when Enter manually reopens without overwriting edits", async () => {
    await act(async () => {
      render(<AllyApp patient="Uncle Lim" date="2026-11-30" time="09:30" location="Demo Clinic" />);
    });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "Edited Clinic" } });
    fireEvent.click(screen.getByRole("button", { name: "Back to upload" }));
    fireEvent.click(screen.getByRole("button", { name: "Enter manually" }));
    expect(screen.getByDisplayValue("2026-11-30")).toBeTruthy();
    expect(screen.getByDisplayValue("09:30")).toBeTruthy();
    expect(screen.getByDisplayValue("Edited Clinic")).toBeTruthy();
  });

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
