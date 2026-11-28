import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ELDER } from "@/config";
import { hasDizzinessPattern } from "@/lib/checkin";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Teman — Caregiver view" },
      { name: "description", content: "Daily voice check-ins in your parent's language." },
    ],
  }),
  component: Dashboard,
});

type Checkin = {
  id: string; created_at: string; elder_name: string | null; meds_taken: boolean | null;
  mood: string | null; symptoms: string | null; urgency: string | null; summary_en: string | null; language: string | null;
};

const MOOD_EMOJI: Record<string, string> = {
  happy: "😊", good: "😊", fine: "🙂", calm: "😌", okay: "🙂", ok: "🙂", tired: "😴",
  sad: "😢", lonely: "🥺", anxious: "😟", worried: "😟", unwell: "🤒", pain: "😣",
};
const moodEmoji = (m: string | null) => MOOD_EMOJI[(m ?? "").toLowerCase().split(/\s/)[0] ?? ""] ?? "💬";

function relTime(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

const DOT: Record<string, string> = { low: "bg-success", med: "bg-warning", high: "bg-destructive" };

function Dashboard() {
  const [rows, setRows] = useState<Checkin[]>([]);
  const [status, setStatus] = useState("idle");
  const [flashId, setFlashId] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setOrigin(window.location.origin);
    const t = setInterval(() => setNow(Date.now()), 30000);
    void supabase.from("checkins").select("*").order("created_at", { ascending: false }).limit(7)
      .then(({ data }) => data && setRows(data));
    void supabase.from("call_status").select("status").eq("id", 1).maybeSingle()
      .then(({ data }) => data && setStatus(data.status));
    const ch = supabase
      .channel(`teman-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "checkins" }, (p) => {
        const row = p.new as Checkin;
        setRows((r) => [row, ...r.filter((x) => x.id !== row.id)].slice(0, 7));
        setFlashId(row.id);
        setNow(Date.now());
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "call_status", filter: "id=eq.1" }, (p) => {
        setStatus((p.new as { status: string }).status);
      })
      .subscribe();
    return () => { clearInterval(t); void supabase.removeChannel(ch); };
  }, []);

  const latest = rows[0];
  const urgent = latest?.urgency === "high";
  const dizzy = hasDizzinessPattern(rows);
  // Editor previews sit behind sign-in; outside callers need the public dev host.
  const publicOrigin = origin.replace(/^https:\/\/id-preview--([^.]+)\./, "https://project--$1-dev.");
  const endpoint = `${publicOrigin}/api/public/log-checkin`;

  return (
    <div className="min-h-screen bg-background">
      {urgent && (
        <div className="bg-destructive px-10 py-5 text-destructive-foreground">
          <p className="text-3xl font-extrabold">🚨 Urgent: {latest.elder_name ?? ELDER.name} needs attention</p>
          {latest.summary_en && <p className="mt-1 text-xl">{latest.summary_en}</p>}
        </div>
      )}
      <div className="mx-auto max-w-7xl px-10 py-10">
        <header className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6">
          <div className="min-w-0">
            <h1 className="text-5xl font-extrabold text-primary">Teman <span className="text-foreground">— Caregiver view</span></h1>
            <p className="mt-2 text-2xl text-muted-foreground">Daily voice check-ins in your parent's language</p>
          </div>
          <CallPill status={status} />
        </header>

        <div className="grid grid-cols-3 gap-6">
          <section className="rounded-3xl bg-card p-7 shadow-sm">
            <div className="flex items-center gap-5">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-secondary text-4xl">👵</div>
              <div>
                <h2 className="text-3xl font-extrabold">{ELDER.name}, {ELDER.age}</h2>
                <p className="text-xl text-muted-foreground">Speaks {ELDER.language}</p>
              </div>
            </div>
            <p className="mt-6 rounded-2xl bg-muted px-5 py-4 text-xl">💊 {ELDER.medication[0]?.toUpperCase()}{ELDER.medication.slice(1)}, daily</p>
          </section>

          <section
            key={latest?.id}
            className={`col-span-2 rounded-3xl bg-card p-7 shadow-sm ${flashId && flashId === latest?.id ? "animate-flash" : ""}`}
          >
            <div className="flex items-baseline justify-between">
              <h2 className="text-2xl font-bold text-muted-foreground">Latest check-in</h2>
              {latest && <span className="text-lg text-muted-foreground">{relTime(latest.created_at, now)} · {latest.language}</span>}
            </div>
            {latest ? (
              <>
                <div className="mt-5 grid grid-cols-3 gap-4 text-xl">
                  <Stat label="Medication" value={latest.meds_taken == null ? "—" : latest.meds_taken ? "✅ Taken" : "❌ Missed"} />
                  <Stat label="Mood" value={`${moodEmoji(latest.mood)} ${latest.mood ?? "—"}`} />
                  <Stat label="Symptoms" value={latest.symptoms || "None"} />
                </div>
                <p className="mt-5 text-2xl leading-relaxed">{latest.summary_en}</p>
              </>
            ) : (
              <p className="mt-5 text-xl text-muted-foreground">No check-ins yet.</p>
            )}
          </section>

          <section className="col-span-2 rounded-3xl bg-card p-7 shadow-sm">
            <h2 className="text-2xl font-bold text-muted-foreground">Last 7 check-ins</h2>
            {dizzy && (
              <div className="mt-4 rounded-2xl bg-warning px-5 py-4 text-xl font-semibold text-warning-foreground">
                ⚠️ Dizziness reported 3 days in a row — consider a GP visit
              </div>
            )}
            <ol className="mt-5 space-y-3">
              {rows.map((r) => (
                <li key={r.id} className="grid grid-cols-[auto_8rem_minmax(0,1fr)] items-center gap-4 text-lg">
                  <span className={`h-4 w-4 rounded-full ${DOT[r.urgency ?? "low"] ?? "bg-muted"}`} />
                  <span className="text-muted-foreground">{new Date(r.created_at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</span>
                  <span className="truncate">{r.meds_taken === false ? "❌ " : ""}{r.symptoms && r.symptoms !== "None" ? r.symptoms : `${moodEmoji(r.mood)} feeling ${r.mood ?? "okay"}`}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="flex flex-col items-center justify-center rounded-3xl bg-card p-7 text-center shadow-sm">
            {origin && <QRCodeSVG value={`${origin}/call`} size={200} fgColor="currentColor" bgColor="transparent" className="text-foreground" />}
            <p className="mt-4 text-2xl font-bold">Scan to answer as {ELDER.name}</p>
          </section>
        </div>

        <Collapsible className="mt-10 rounded-2xl border bg-card px-6 py-4">
          <CollapsibleTrigger className="text-lg font-semibold text-muted-foreground">⚙️ Setup</CollapsibleTrigger>
          <CollapsibleContent className="mt-3 space-y-2">
            <p className="text-muted-foreground">Check-in webhook URL (POST JSON) for your ElevenLabs agent tool:</p>
            <div className="flex items-center gap-3">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-muted px-4 py-2">{endpoint}</code>
              <button
                onClick={() => { void navigator.clipboard.writeText(endpoint); toast.success("Copied"); }}
                className="flex shrink-0 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-primary-foreground"
              >
                <Copy className="h-4 w-4" /> Copy
              </button>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-muted px-5 py-4">
      <p className="text-base text-muted-foreground">{label}</p>
      <p className="mt-1 font-bold capitalize">{value}</p>
    </div>
  );
}

function CallPill({ status }: { status: string }) {
  if (status === "live")
    return (
      <span className="flex items-center gap-3 rounded-full bg-success px-6 py-3 text-xl font-bold text-success-foreground">
        <span className="h-3 w-3 animate-ping rounded-full bg-success-foreground" /> On call with Teman
      </span>
    );
  return (
    <span className="rounded-full bg-muted px-6 py-3 text-xl font-semibold text-muted-foreground">
      {status === "ended" ? "Call ended" : "Idle"}
    </span>
  );
}
