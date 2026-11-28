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
