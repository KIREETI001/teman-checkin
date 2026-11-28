import type { AllyState } from "@/ally/contracts";
import { singaporeAppointmentDate, singaporeTime } from "./appointment-display";

export interface HandoverSearch {
  patient?: string;
  reason?: string;
  date?: string;
  time?: string;
  location?: string;
}

export const DEMO_APPOINTMENT = { date: "2026-11-30", time: "09:30", location: "Demo Clinic" };

export function handoverSearch(search: Record<string, unknown>): HandoverSearch {
  const result: HandoverSearch = {};
  for (const key of ["patient", "reason", "location"] as const) {
    if (typeof search[key] === "string") result[key] = search[key];
  }
  if (typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"]))
    result.date = search["date"];
  if (typeof search["time"] === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(search["time"]))
    result.time = search["time"];
  return result;
}

export function familyPlanSummary(state: AllyState | null): string {
  const request = state?.request;
  if (!request) return "No plan yet";
  const name = request.recipient.label;
  if (request.requestStatus === "accepted") {
    const appointment = state?.appointment;
    return `✅ ${name} accepted${appointment ? ` — ${singaporeAppointmentDate(appointment.date)}, ${singaporeTime(appointment.time)} · ${appointment.location}` : ""}`;
  }
  if (request.requestStatus === "declined") return `${name} declined`;
  if (request.requestStatus === "expired") return "Request expired";
  if (request.requestStatus === "draft") return "Plan ready to send";
  if (request.requestStatus === "delivery_uncertain") return "Delivery uncertain";
  return `Waiting for ${name}…`;
}

export function calendarSummary(state: AllyState | null): string {
  const status = state?.request?.calendarStatus;
  if (!status || status === "not_requested") return "Calendar: not added yet";
  if (status === "created" || status === "sent") return "Calendar: event added";
  if (status === "failed") return "Calendar: needs attention";
  if (status === "uncertain") return "Calendar: awaiting verification";
  return "Calendar: pending";
}
