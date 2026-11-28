import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileText,
  Heart,
  Info,
  Leaf,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import type { AllyState, CareRequest, ConfirmAppointmentInput } from "./contracts";
import { api } from "./lib/api";
import { bootstrapSession, getSession, clearSession } from "./lib/demo-session";
import VoicePanel from "./components/VoicePanel";
import { ALLY_API_BASE_URL } from "@/config";
import type { HandoverSearch } from "@/lib/family-plan";

const configured = Boolean(ALLY_API_BASE_URL);
const EMPTY: AllyState = {
  generation: 1,
  expiresAt: "",
  appointment: null,
  request: null,
  recipients: [],
  transportStatus: "unassigned",
  mode: configured ? "live" : "preview",
};
const formDefault = {
  date: "2026-11-30",
  time: "09:30",
  location: "Demo Clinic",
  patientLabel: "Mum",
};

function appointmentDate(value: string) {
  if (!value) return "Monday, 30 November";
  return new Date(`${value}T12:00:00+08:00`).toLocaleDateString("en-SG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Singapore",
  });
}
function displayTime(time: string) {
  const match =
    time.match(/(?:T)?(\d{2}):(\d{2})(?::\d{2})?(?:\+08:00|Z)?$/) || time.match(/T(\d{2}):(\d{2})/);
  if (!match) return time;
  const h = Number(match[1]);
  return `${h % 12 || 12}:${match[2]}${h < 12 ? "am" : "pm"}`;
}
function labelStatus(status: string) {
  return status.replaceAll("_", " ").replace(/^./, (char) => char.toUpperCase());
}

export default function AllyApp({ patient, date, time, location }: HandoverSearch) {
  const defaultPatientLabel = patient || "Mum";
  const [state, setState] = useState<AllyState>(EMPTY);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sessionReady, setSessionReady] = useState(!configured);
  const [appointmentForm, setAppointmentForm] = useState({
    ...formDefault,
    ...(date ? { date } : {}),
    ...(time ? { time } : {}),
    ...(location ? { location } : {}),
    patientLabel: defaultPatientLabel,
  });
  const [showManual, setShowManual] = useState(false);
  const [manualEntry, setManualEntry] = useState(Boolean(date || time || location));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("11:00");
  const [showSetup, setShowSetup] = useState(false);
  const uploadInput = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  const fetching = useRef(false);
  const previousAppointment = useRef<string | null>(null);
  const preview = state.mode === "preview";
  const appointment = state.appointment;
  const request = state.request;
  const confirmed = Boolean(appointment?.confirmedAt);
  const applyQueryDefaults = useCallback(() => {
    if (confirmed) return;
    setAppointmentForm((form) => ({
      ...form,
      date: form.date || date || "",
      time: form.time || time || "",
      location: form.location || location || "",
    }));
  }, [confirmed, date, time, location]);
  const recipient = state.recipients[0];
  const monthLabel = appointment?.date
    ? new Date(`${appointment.date}T12:00:00+08:00`)
        .toLocaleDateString("en-SG", { month: "short", timeZone: "Asia/Singapore" })
        .toUpperCase()
    : "DEMO";
  const telegramDelivered =
    request?.telegramStatus === "sent" ||
    request?.requestStatus === "accepted" ||
    request?.requestStatus === "declined";

  const refresh = useCallback(async () => {
    if (fetching.current) return;
    fetching.current = true;
    try {
      const next = await api.getState();
      if (mounted.current) {
        setState(next);
        setSessionReady(true);
      }
    } catch (caught) {
      if (!mounted.current) return;
      const message =
        caught instanceof Error ? caught.message : "Could not refresh the family plan.";
      if (/expired|unauthori|session|401/i.test(message)) {
        clearSession();
        setSessionReady(false);
      }
    } finally {
      fetching.current = false;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    async function init() {
      if (getSession() && mounted.current) setSessionReady(true);
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const token = fragment.get("demo");
      if (token) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        try {
          await bootstrapSession(token);
          if (mounted.current) setSessionReady(true);
        } catch {
          if (mounted.current)
            setError(
              "This demo link is invalid or has expired. Ask the operator for a fresh private link.",
            );
        }
      }
      await refresh();
    }
    void init();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 2000);
    return () => {
      mounted.current = false;
      clearInterval(interval);
    };
  }, [refresh]);

  useEffect(() => {
    if (appointment && previousAppointment.current !== appointment.id) {
      setAppointmentForm({
        date: appointment.date || (!confirmed ? date : "") || "",
        time: appointment.time || (!confirmed ? time : "") || "",
        location: appointment.location || (!confirmed ? location : "") || "",
        patientLabel: appointment.patientLabel || defaultPatientLabel,
      });
      previousAppointment.current = appointment.id;
    }
  }, [appointment, defaultPatientLabel, confirmed, date, time, location]);

  useEffect(() => {
    if (manualEntry || appointment) applyQueryDefaults();
  }, [manualEntry, appointment?.id, applyQueryDefaults]);

  async function action(name: string, work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(name);
    setError("");
    setNotice("");
    try {
      await work();
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy("");
    }
  }

  async function extract(file: File) {
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setError("Choose a JPEG or PNG appointment image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Please choose an image smaller than 2 MB.");
      return;
    }
    await action("extract", async () => {
      const extracted = await api.extractAppointment(file);
      setAppointmentForm({
        date: extracted.date || (!extracted.confirmedAt ? date : "") || "",
        time: extracted.time || (!extracted.confirmedAt ? time : "") || "",
        location: extracted.location || (!extracted.confirmedAt ? location : "") || "",
        patientLabel: extracted.patientLabel || defaultPatientLabel,
      });
      previousAppointment.current = extracted.id;
      setNotice(
        preview
          ? "Sample details loaded locally. No live image extraction has occurred."
          : "Check the extracted details before confirming.",
      );
    });
  }

  async function loadSample() {
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 1200;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#fffdf7";
    context.fillRect(0, 0, 1000, 1200);
    context.fillStyle = "#244f42";
    context.font = "bold 34px Arial";
    context.fillText("DEMO CLINIC — SYNTHETIC DOCUMENT", 70, 100);
    context.font = "26px Arial";
    [
      "Appointment confirmation",
      "",
      "Patient: Mum (fictional)",
      "Date: Monday, 30 November 2026",
      "Time: 9:30am",
      "Time zone: Asia/Singapore",
      "Location: Demo Clinic",
      "",
      "For demonstration only. Not a real appointment.",
      "No support window is specified in this letter.",
    ].forEach((line, i) => context.fillText(line, 70, 220 + i * 65));
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) await extract(new File([blob], "demo-appointment.png", { type: "image/png" }));
  }

  async function confirmAppointment() {
    const input: ConfirmAppointmentInput = {
      appointmentId: appointment?.id || "manual",
      ...appointmentForm,
      timezone: "Asia/Singapore",
    };
    await action("confirm", async () => {
      await api.confirmAppointment(input);
      setManualEntry(false);
    });
  }

  async function prepareRequest() {
    if (!appointment || !recipient) return;
    await action("prepare", () =>
      api.prepareRequest({
        recipientLabel: recipient.label,
        responsibility: "accompaniment",
        supportStart: `${appointment.date}T${startTime}:00+08:00`,
        supportEnd: `${appointment.date}T${endTime}:00+08:00`,
      }),
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <a className="brand" href="#" aria-label="ALLY home">
          <span className="brand-mark">
            <Leaf size={23} />
          </span>
          <span>
            ally<span className="brand-dot">.</span>
          </span>
        </a>
        <div className="workspace-title">
          <span className="header-divider" />
          Family care workspace
          <ChevronDown size={13} />
        </div>
        <div className="header-right">
          <span className="demo-badge">
            <span />
            Synthetic demo
          </span>
          <button
            className="avatar"
            onClick={() => setShowSetup(true)}
            aria-label="View demo setup"
          >
            A
          </button>
        </div>
      </header>

      <main className="main-content">
        <div className="greeting-row">
          <span className="eyebrow">
            <span className="tiny-line" /> A LITTLE SUPPORT GOES A LONG WAY
          </span>
          <span className="today-label">Made for the people who show up.</span>
        </div>
        <div className="hero">
          <div>
            <h1>A little less to carry.</h1>
            <p>
              From an appointment letter to a plan your family agrees on.
              <br className="desktop-break" /> Talk it through. Share the care.
            </p>
          </div>
          <div className="hero-note">
            <span className="small-heart">
              <Heart size={16} />
            </span>
            <span>
              Care is a team effort.
              <br />
              <strong>You don't have to do it alone.</strong>
            </span>
          </div>
        </div>

        {preview && (
          <div className="preview-banner">
            <Info size={16} />
            <span>
              <strong>Interactive preview</strong> · Explore the workflow with fictional details.
              Voice, Telegram and Calendar aren't connected yet.
            </span>
            <button onClick={() => setShowSetup(true)}>
              Connection details
              <ArrowUpRight size={13} />
            </button>
          </div>
        )}
        {!preview && !sessionReady && (
          <div className="preview-banner">
            <ShieldCheck size={17} />
            <span>
              <strong>Private demo access needed.</strong> Open your operator link to coordinate
              this household.
            </span>
          </div>
        )}
        {error && (
          <div className="error-banner" role="alert">
            <Info size={17} />
            <span>{error}</span>
            <button aria-label="Dismiss error" onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}
        {notice && (
          <div className="notice-banner" role="status">
            <CheckCircle2 size={16} />
            {notice}
          </div>
        )}

        <div className="workspace-grid">
          <div className="main-column">
            <section className="appointment-card" aria-labelledby="appointment-title">
              <div className="section-heading">
                <div className="heading-icon">
                  <FileText size={19} />
                </div>
                <div>
                  <h2 id="appointment-title">Start with the appointment</h2>
                  <p>One photo. The important details, in one place.</p>
                </div>
                <span className={"step-pill " + (confirmed ? "completed" : "")}>
                  {confirmed ? (
                    <>
                      <Check size={12} /> Confirmed
                    </>
                  ) : (
                    "STEP 01"
                  )}
                </span>
              </div>
              {!appointment && !manualEntry ? (
                <div
                  className="upload-area"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const file = event.dataTransfer.files[0];
                    if (file) void extract(file);
                  }}
                >
                  <div className="upload-paper">
                    <FileText size={30} strokeWidth={1.4} />
                    <span className="upload-plus">
                      <Plus size={12} />
                    </span>
                  </div>
                  <h3>Drop your appointment letter here</h3>
                  <p>A photo or screenshot is all you need.</p>
                  <button
                    className="button button-outline"
                    onClick={() => uploadInput.current?.click()}
                    disabled={Boolean(busy) || !sessionReady}
                  >
                    {busy === "extract" ? (
                      <LoaderCircle size={15} className="spin" />
                    ) : (
                      <Upload size={15} />
                    )}
                    Choose an image
                  </button>
                  <span className="file-hint">JPG or PNG · up to 2 MB · fictional data only</span>
                </div>
              ) : (
                <div className="appointment-form">
                  <div className="appointment-document">
                    <div className="document-mini">
                      <FileText size={24} />
                    </div>
                    <div>
                      <strong>
                        {manualEntry
                          ? "Manual entry · no image extraction"
                          : preview
                            ? "Sample appointment"
                            : "Appointment details"}
                      </strong>
                      <span>
                        {confirmed ? "Reviewed and confirmed" : "Please check every detail"}
                      </span>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => {
                        applyQueryDefaults();
                        uploadInput.current?.click();
                      }}
                      disabled={Boolean(busy) || Boolean(request)}
                    >
                      Replace
                    </button>
                  </div>
                  <div className="form-grid">
                    <label>
                      Patient
                      <input
                        value={appointmentForm.patientLabel}
                        onChange={(e) =>
                          setAppointmentForm({ ...appointmentForm, patientLabel: e.target.value })
                        }
                        disabled={confirmed}
                      />
                    </label>
                    <label>
                      Date
                      <input
                        type="date"
                        value={appointmentForm.date}
                        onChange={(e) =>
                          setAppointmentForm({ ...appointmentForm, date: e.target.value })
                        }
                        disabled={confirmed}
                      />
                    </label>
                    <label>
                      Time
                      <input
                        type="time"
                        value={appointmentForm.time}
                        onChange={(e) =>
                          setAppointmentForm({ ...appointmentForm, time: e.target.value })
                        }
                        disabled={confirmed}
                      />
                    </label>
                    <label>
                      Location
                      <input
                        value={appointmentForm.location}
                        onChange={(e) =>
                          setAppointmentForm({ ...appointmentForm, location: e.target.value })
                        }
                        disabled={confirmed}
                      />
                    </label>
                  </div>
                  <div className="confirmation-row">
                    <span>
                      <ShieldCheck size={14} />
                      Asia/Singapore · check against your letter
                    </span>
                    {!confirmed && (
                      <button
                        className="button button-primary"
                        disabled={
                          Boolean(busy) ||
                          !sessionReady ||
                          !appointmentForm.date ||
                          !appointmentForm.time ||
                          !appointmentForm.location
                        }
                        onClick={() => void confirmAppointment()}
                      >
                        {busy === "confirm" ? (
                          <LoaderCircle className="spin" size={15} />
                        ) : (
                          <Check size={15} />
                        )}
                        Confirm details
                      </button>
                    )}
                  </div>
                  {!confirmed && appointment && appointment.sourceExcerpts.length > 0 && (
                    <details className="source-details">
                      <summary>See text from the letter</summary>
                      {appointment.sourceExcerpts.map((text, index) => (
                        <p key={index}>{text}</p>
                      ))}
                    </details>
                  )}
                </div>
              )}
              <input
                ref={uploadInput}
                type="file"
                accept="image/png,image/jpeg"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void extract(file);
                  event.target.value = "";
                }}
              />
              {!appointment && (
                <div className="sample-row">
                  <span>
                    <Sparkles size={13} />
                    Just exploring?
                  </span>
                  <button
                    className="text-button"
                    onClick={() => void loadSample()}
                    disabled={Boolean(busy) || !sessionReady}
                  >
                    Use a sample letter
                    <ArrowRight size={13} />
                  </button>
                  <span>or</span>
                  <button
                    className="text-button"
                    onClick={() => setManualEntry(!manualEntry)}
                    disabled={!sessionReady}
                  >
                    {manualEntry ? "Back to upload" : "Enter manually"}
                  </button>
                </div>
              )}
            </section>

            <VoicePanel
              enabled={!preview && sessionReady && confirmed}
              onRefresh={() => void refresh()}
            />

            <section className="request-card" aria-labelledby="request-title">
              <div className="section-heading">
                <div className="heading-icon peach">
                  <Users size={19} />
                </div>
                <div>
                  <h2 id="request-title">A clear ask. A shared plan.</h2>
                  <p>Nothing is sent until you've checked the details.</p>
                </div>
                <span className="step-pill">STEP 03</span>
              </div>
              {request ? (
                <RequestReview
                  request={request}
                  preview={preview}
                  busy={busy}
                  onSend={() =>
                    void action("send", () =>
                      api.confirmRequest(request.requestId, request.requestVersion),
                    )
                  }
                />
              ) : (
                <div className="empty-request">
                  <span className="empty-icon">
                    <MessageCircle size={26} strokeWidth={1.2} />
                  </span>
                  <div>
                    <strong>Your request will appear here</strong>
                    <p>After confirming the appointment, ask ALLY who can help.</p>
                  </div>
                </div>
              )}
              <button
                className="manual-toggle"
                onClick={() => setShowManual(!showManual)}
                aria-expanded={showManual}
              >
                <span>Prefer to type your request?</span>
                <ChevronDown
                  size={15}
                  style={{ transform: showManual ? "rotate(180deg)" : "none" }}
                />
              </button>
              {showManual && (
                <form
                  className="typed-request"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void prepareRequest();
                  }}
                >
                  <p>
                    Ask <strong>{recipient?.label || "your configured recipient"}</strong> to
                    accompany {appointment?.patientLabel || defaultPatientLabel}. This support
                    window comes from you, not the letter.
                  </p>
                  <div className="form-grid two">
                    <label>
                      From
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                      />
                    </label>
                    <label>
                      Until
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                      />
                    </label>
                  </div>
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={
                      !confirmed ||
                      !recipient ||
                      Boolean(busy) ||
                      Boolean(request && request.requestStatus !== "draft")
                    }
                  >
                    {busy === "prepare" ? (
                      <LoaderCircle size={15} className="spin" />
                    ) : (
                      <FileText size={15} />
                    )}
                    Prepare request
                  </button>
                  {!confirmed && (
                    <span className="muted-small">Confirm the appointment first.</span>
                  )}
                </form>
              )}
            </section>
          </div>

          <aside className="side-column">
            <section className="family-card">
              <div className="section-label">
                <Users size={16} /> YOUR CARE CIRCLE
              </div>
              <h3>A few people. One shared plan.</h3>
              <div className="family-member">
                <span className="person-avatar aisha">A</span>
                <div>
                  <strong>
                    Aisha <span>You</span>
                  </strong>
                  <p>Keeping everyone in the loop</p>
                </div>
                <span className="member-dot" />
              </div>
              <div className="family-member">
                <span className="person-avatar ben">B</span>
                <div>
                  <strong>{recipient?.label || "Ben"}</strong>
                  <p>{preview ? "Demo recipient · not connected" : "Responds in Telegram"}</p>
                </div>
                <MessageCircle size={17} className="muted-icon" />
              </div>
              <div className="care-circle-note">
                <Heart size={14} />
                Small handovers. More peace of mind.
              </div>
            </section>

            <section className="plan-card">
              <div className="section-label">
                <CalendarDays size={16} /> THE NEXT APPOINTMENT
              </div>
              <div className="appointment-date-row">
                <span className="date-block">
                  <small>{monthLabel}</small>
                  <strong>{appointment ? Number(appointment.date.slice(-2)) || "—" : "30"}</strong>
                </span>
                <div>
                  <h3>{appointment?.patientLabel || defaultPatientLabel}'s appointment</h3>
                  <p>
                    {appointment ? appointmentDate(appointment.date) : "No appointment confirmed"}
                  </p>
                </div>
              </div>
              <div className="logistic-line">
                <Clock3 size={15} />
                {appointment ? displayTime(appointment.time) : "Time to be confirmed"}
              </div>
              <div className="logistic-line">
                <MapPin size={15} />
                {appointment?.location || "Upload a letter to get started"}
              </div>
              {!appointment && (
                <p className="muted-small">Sample date shown · no real appointment</p>
              )}
              <div className="soft-divider" />
              <h4>Who's covering what?</h4>
              <div className="responsibility">
                <span
                  className={
                    "responsibility-icon " +
                    (request?.requestStatus === "accepted" ? "accepted" : "")
                  }
                >
                  <Users size={16} />
                </span>
                <div>
                  <strong>Accompaniment</strong>
                  <p>
                    {request?.requestStatus === "accepted"
                      ? `${request.recipient.label} has accepted`
                      : request?.requestStatus === "declined"
                        ? `${request.recipient.label} declined`
                        : request &&
                            ["sending", "sent", "delivery_uncertain"].includes(
                              request.requestStatus,
                            )
                          ? `Waiting for ${request.recipient.label}`
                          : "No one assigned yet"}
                  </p>
                </div>
                <span
                  className={"status-dot " + (request?.requestStatus === "accepted" ? "green" : "")}
                />
              </div>
              <div className="responsibility">
                <span className="responsibility-icon transport">
                  <ArrowUpRight size={17} />
                </span>
                <div>
                  <strong>Transport</strong>
                  <p>Still needs a hand</p>
                </div>
                <span className="unassigned-tag">Unassigned</span>
              </div>
              <div className="outstanding-note">
                <Info size={15} />
                <p>
                  Accompaniment and transport are separate. Accepting one doesn't cover the other.
                </p>
              </div>
            </section>

            <section className="connections-card">
              <div className="section-label">
                <CheckCheck size={16} /> THE HANDOVER
              </div>
              <div className="connection-step">
                <span className={"connection-node " + (telegramDelivered ? "done" : "")}>
                  {telegramDelivered ? <Check size={12} /> : 1}
                </span>
                <div>
                  <strong>Ask in Telegram</strong>
                  <p>
                    {request ? labelStatus(request.telegramStatus) : "Waiting for your request"}
                  </p>
                </div>
              </div>
              <div className="connection-step">
                <span
                  className={
                    "connection-node " + (request?.requestStatus === "accepted" ? "done" : "")
                  }
                >
                  {request?.requestStatus === "accepted" ? <Check size={12} /> : 2}
                </span>
                <div>
                  <strong>Receive an answer</strong>
                  <p>
                    {request
                      ? labelStatus(request.requestStatus)
                      : "Only Ben can accept his request"}
                  </p>
                </div>
              </div>
              <div className="connection-step">
                <span
                  className={
                    "connection-node " + (request?.calendarStatus === "created" ? "done" : "")
                  }
                >
                  {request?.calendarStatus === "created" ? <Check size={12} /> : 3}
                </span>
                <div>
                  <strong>Record in Calendar</strong>
                  <p>
                    {request?.calendarStatus === "created"
                      ? "Event created"
                      : request?.requestStatus === "accepted"
                        ? "Accepted · Calendar pending"
                        : "After Ben accepts"}
                  </p>
                  {request?.calendarEventUrl && (
                    <a
                      className="calendar-link"
                      href={request.calendarEventUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open real event
                      <ArrowUpRight size={12} />
                    </a>
                  )}
                  {request?.requestStatus === "accepted" &&
                    request.calendarStatus !== "created" && (
                      <button
                        className="text-button"
                        disabled={Boolean(busy)}
                        onClick={() =>
                          void action("calendar", () => api.retryCalendar(request.requestId))
                        }
                      >
                        Retry Calendar
                      </button>
                    )}
                </div>
              </div>
            </section>
            <p className="privacy-note">
              <ShieldCheck size={14} />
              Fictional details. Real coordination.
              <br />
              No medical advice. No patient records.
            </p>
          </aside>
        </div>

        <footer>
          <span>
            <Leaf size={14} />
            Built for the people behind the care.
          </span>
          <button
            onClick={() => {
              if (
                window.confirm(
                  "Reset this demo? Active or unresolved provider operations will prevent reset.",
                )
              )
                void action("reset", async () => {
                  await api.reset(state.generation);
                  previousAppointment.current = null;
                  setNotice("Demo reset. A fresh private link may be required.");
                });
            }}
            disabled={Boolean(busy) || !sessionReady}
          >
            <RotateCcw size={12} />
            Reset demo
          </button>
        </footer>
      </main>

      {showSetup && (
        <div className="modal-backdrop" onClick={() => setShowSetup(false)}>
          <section
            className="setup-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="setup-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              aria-label="Close connection details"
              onClick={() => setShowSetup(false)}
            >
              <X size={20} />
            </button>
            <span className="eyebrow">DEMO CONNECTIONS</span>
            <h2 id="setup-title">Ready when your tools are.</h2>
            <p>
              This interface uses ElevenLabs for voice and a protected Supabase backend for
              Telegram, Google Calendar and image extraction.
            </p>
            <ul>
              <li>
                <span>Supabase API</span>
                <strong>
                  {configured ? "Configured · verify live operations" : "Not configured"}
                </strong>
              </li>
              <li>
                <span>Voice & integrations</span>
                <strong>{preview ? "Not connected in preview" : "Server managed"}</strong>
              </li>
              <li>
                <span>Care data</span>
                <strong>Synthetic demo only</strong>
              </li>
            </ul>
            <p className="muted-small">
              Provider secrets belong in Supabase secrets. Never enter API keys into this page or
              share your private demo link publicly.
            </p>
            <button className="button button-primary" onClick={() => setShowSetup(false)}>
              Back to the workspace
              <ArrowRight size={15} />
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

function RequestReview({
  request,
  preview,
  busy,
  onSend,
}: {
  request: CareRequest;
  preview: boolean;
  busy: string;
  onSend: () => void;
}) {
  const canSend = request.requestStatus === "draft" && request.requiresConfirmation;
  return (
    <div className="request-review">
      <div className="request-topline">
        <span className="recipient-bubble">{request.recipient.label.slice(0, 1)}</span>
        <div>
          <strong>{request.recipient.label} · Accompaniment</strong>
          <p>
            {displayTime(request.supportStart)} – {displayTime(request.supportEnd)} ·{" "}
            {request.location}
          </p>
        </div>
        <span className="step-pill">{labelStatus(request.requestStatus)}</span>
      </div>
      <blockquote>{request.readbackText}</blockquote>
      {request.errorMessage && <p className="request-error">{request.errorMessage}</p>}
      {canSend ? (
        <div className="send-row">
          <span>
            {preview
              ? "Preview only · no message will be sent"
              : "Ben can accept or decline in Telegram."}
          </span>
          <button
            className="button button-primary"
            onClick={onSend}
            disabled={Boolean(busy) || preview}
          >
            {busy === "send" ? <LoaderCircle size={15} className="spin" /> : <Send size={15} />}Send
            request
          </button>
        </div>
      ) : (
        <div className="sent-note">
          <CheckCircle2 size={16} />
          {request.requestStatus === "accepted"
            ? "Ben has accepted. Calendar status is shown separately."
            : request.requestStatus === "declined"
              ? "Ben declined this request."
              : request.requestStatus === "delivery_uncertain"
                ? "Delivery is uncertain. Check the Telegram chat before any resend."
                : "Request recorded. Waiting for the verified next step."}
        </div>
      )}
    </div>
  );
}
