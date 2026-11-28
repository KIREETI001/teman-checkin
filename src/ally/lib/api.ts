import { ALLY_API_BASE_URL } from "@/config";
import type {
  AllyState,
  Appointment,
  CareRequest,
  ConfirmAppointmentInput,
  PrepareRequestInput,
  VoiceSessionResponse,
} from "./contracts";
import { getSession, clearSession } from "./demo-session";
const base = ALLY_API_BASE_URL.replace(/\/$/, "");
export const isPreview = !base;
const emptyState = (): AllyState => ({
  generation: 1,
  expiresAt: new Date(Date.now() + 7200000).toISOString(),
  appointment: null,
  request: null,
  recipients: [{ id: "preview-ben", label: "Ben" }],
  transportStatus: "unassigned",
  mode: "preview",
});
let storedPreviewState: AllyState | undefined;
function getPreviewState(): AllyState {
  return (storedPreviewState ??= emptyState());
}
async function call<T>(path: string, body?: unknown): Promise<T> {
  const session = getSession();
  if (!session) throw new Error("Open your private demo link to connect this session.");
  const headers: Record<string, string> = { "X-Demo-Session": session.sessionToken };
  if (body && !(body instanceof FormData)) headers["Content-Type"] = "application/json";
  const response = await fetch(`${base}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers,
    ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) clearSession();
    throw new Error(data.error?.message || "The request could not be completed.");
  }
  return data;
}
const copy = <T>(v: T): T => structuredClone(v);
export const api = {
  async getState(): Promise<AllyState> {
    return isPreview ? copy(getPreviewState()) : call("/state");
  },
  async extractAppointment(file: File): Promise<Appointment> {
    if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 2 * 1024 * 1024)
      throw new Error("Choose a JPEG or PNG under 2MB.");
    if (isPreview) {
      const a: Appointment = {
        id: "preview-appointment",
        date: "2026-11-30",
        time: "09:30",
        timezone: "Asia/Singapore",
        location: "Demo Clinic",
        patientLabel: "Mum",
        confirmedAt: null,
        sourceExcerpts: ["Preview fixture — no image analysis was performed."],
      };
      getPreviewState().appointment = a;
      return copy(a);
    }
    const data = new FormData();
    data.set("file", file);
    return call("/appointments/extract", data);
  },
  async confirmAppointment(input: ConfirmAppointmentInput): Promise<Appointment> {
    if (isPreview) {
      if (!input.date || !input.time || !input.location.trim())
        throw new Error("Enter the appointment date, time and location.");
      const appointment: Appointment = {
        id: input.appointmentId === "manual" ? crypto.randomUUID() : input.appointmentId,
        date: input.date,
        time: input.time,
        timezone: "Asia/Singapore",
        location: input.location,
        patientLabel: input.patientLabel,
        sourceExcerpts: getPreviewState().appointment?.sourceExcerpts || [
          "Manual preview entry — no image analysis was performed.",
        ],
        confirmedAt: new Date().toISOString(),
      };
      getPreviewState().appointment = appointment;
      getPreviewState().request = null;
      return copy(appointment);
    }
    return call("/appointments/confirm", input);
  },
  async prepareRequest(input: PrepareRequestInput): Promise<CareRequest> {
    if (isPreview) {
      const a = getPreviewState().appointment;
      if (!a?.confirmedAt) throw new Error("Confirm the appointment first.");
      if (input.recipientLabel.toLowerCase() !== "ben")
        throw new Error("Only Ben is configured for this demo.");
      if (Date.parse(input.supportEnd) <= Date.parse(input.supportStart))
        throw new Error("End time must follow start time.");
      const r: CareRequest = {
        requestId: crypto.randomUUID(),
        requestVersion: (getPreviewState().request?.requestVersion || 0) + 1,
        recipient: { id: "preview-ben", label: "Ben" },
        responsibility: "accompaniment",
        supportStart: input.supportStart,
        supportEnd: input.supportEnd,
        timezone: "Asia/Singapore",
        location: a.location,
        readbackText: `Ask Ben to accompany ${a.patientLabel} to ${a.location}, from ${new Date(input.supportStart).toLocaleString("en-SG", { timeZone: "Asia/Singapore" })} to ${new Date(input.supportEnd).toLocaleTimeString("en-SG", { timeZone: "Asia/Singapore", hour: "numeric", minute: "2-digit" })}. Transport is still unassigned.`,
        requiresConfirmation: true,
        requestStatus: "draft",
        telegramStatus: "not_requested",
        calendarStatus: "not_requested",
        calendarEventUrl: null,
        errorMessage: null,
      };
      getPreviewState().request = r;
      return copy(r);
    }
    return call("/requests/prepare", input);
  },
  async confirmRequest(id: string, requestVersion: number): Promise<CareRequest> {
    if (isPreview)
      throw new Error("Preview only: connect Telegram and the backend to send a real request.");
    return call(`/requests/${id}/confirm`, { requestVersion });
  },
  async retryCalendar(id: string): Promise<CareRequest> {
    if (isPreview) throw new Error("Calendar is not connected in preview.");
    return call(`/requests/${id}/retry-calendar`, {});
  },
  async createVoiceSession(): Promise<VoiceSessionResponse> {
    if (isPreview) throw new Error("Voice requires the connected backend and ElevenLabs API key.");
    return call("/voice/session", {});
  },
  async reset(generation: number): Promise<unknown> {
    if (isPreview) {
      storedPreviewState = emptyState();
      return { ok: true };
    }
    return call("/demo/reset", { generation });
  },
};
