export type Urgency = "low" | "med" | "high";

export function normalizeUrgency(v: unknown): Urgency {
  const s = String(v ?? "").trim().toLowerCase();
  if (s === "high" || s === "urgent") return "high";
  if (s === "med" || s === "medium" || s === "moderate") return "med";
  return "low";
}

export function coerceBool(v: unknown): boolean | null {
  if (typeof v === "boolean") return v;
  const s = String(v ?? "").trim().toLowerCase();
  if (["true", "yes", "1"].includes(s)) return true;
  if (["false", "no", "0"].includes(s)) return false;
  return null;
}

export function normalizeCheckin(body: Record<string, unknown>) {
  const str = (v: unknown) => (v == null || v === "" ? null : String(v));
  return {
    elder_name: str(body["elder_name"]) ?? "Ah Ma",
    meds_taken: coerceBool(body["meds_taken"]),
    mood: str(body["mood"]),
    symptoms: str(body["symptoms"]),
    urgency: normalizeUrgency(body["urgency"]),
    summary_en: str(body["summary_en"]),
    language: str(body["language"]),
  };
}

export function hasDizzinessPattern(rows: { symptoms: string | null }[]): boolean {
  return rows.slice(0, 5).filter((r) => (r.symptoms ?? "").toLowerCase().includes("dizz")).length >= 3;
}
