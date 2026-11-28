export type RequestStatus =
  | "draft"
  | "confirmed"
  | "sending"
  | "sent"
  | "delivery_uncertain"
  | "accepted"
  | "declined"
  | "expired";
export type JobStatus =
  | "not_requested"
  | "pending"
  | "creating"
  | "sending"
  | "created"
  | "sent"
  | "failed"
  | "uncertain";
export interface Appointment {
  id: string;
  date: string;
  time: string;
  timezone: "Asia/Singapore";
  location: string;
  patientLabel: string;
  confirmedAt: string | null;
  sourceExcerpts: string[];
}
export interface CareRequest {
  requestId: string;
  requestVersion: number;
  recipient: { id: string; label: string };
  responsibility: "accompaniment";
  supportStart: string;
  supportEnd: string;
  timezone: "Asia/Singapore";
  location: string;
  readbackText: string;
  requiresConfirmation: boolean;
  requestStatus: RequestStatus;
  telegramStatus: JobStatus;
  calendarStatus: JobStatus;
  calendarEventUrl: string | null;
  errorMessage: string | null;
}
export interface AllyState {
  generation: number;
  expiresAt: string;
  appointment: Appointment | null;
  request: CareRequest | null;
  recipients: { id: string; label: string }[];
  transportStatus: "unassigned";
  mode: "live" | "preview";
}
export interface SessionResponse {
  sessionToken: string;
  expiresAt: string;
  generation: number;
}
export interface VoiceSessionResponse {
  conversationToken: string;
  expiresAt: string;
  dynamicVariables: { secret__session_token: string };
}
export interface ConfirmAppointmentInput {
  appointmentId: string;
  date: string;
  time: string;
  location: string;
  patientLabel: string;
  timezone: "Asia/Singapore";
}
export interface PrepareRequestInput {
  recipientLabel: string;
  responsibility: "accompaniment";
  supportStart: string;
  supportEnd: string;
}
export interface SessionContext {
  householdId: string;
  generation: number;
  sessionId: string;
  expiresAt: string;
  role: "operator" | "voice";
}
export interface ApiError {
  error: { code: string; message: string; retryable: boolean };
}

// Response conventions: /state returns AllyState; extraction/confirmation returns Appointment;
// prepare/confirm/retry returns CareRequest; /voice/session returns VoiceSessionResponse.
// Main API /requests/prepare is a protected typed recovery route using identical domain rules.
// Never use preview mode to represent real provider success.
