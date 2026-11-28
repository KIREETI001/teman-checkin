import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, ChevronDown, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { LANGS, LANG_CODES } from "@/config";
import { hasDizzinessPattern } from "@/lib/checkin";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { TemanHeader } from "@/components/TemanHeader";
import { FamilyPlanCard } from "@/components/FamilyPlanCard";
import { CaregiverQuestions } from "@/components/CaregiverQuestions";
import { DEMO_APPOINTMENT } from "@/lib/family-plan";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Teman — Caregiver view" },
      { name: "description", content: "Daily voice check-ins in English, 华语, Melayu & தமிழ்" },
      { property: "og:title", content: "Teman — Caregiver view" },
      {
        property: "og:description",
        content: "Daily voice check-ins in English, 华语, Melayu & தமிழ்",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

type Checkin = {
  id: string;
  created_at: string;
  elder_name: string | null;
  meds_taken: boolean | null;
  mood: string | null;
  symptoms: string | null;
  urgency: string | null;
  summary_en: string | null;
  language: string | null;
};

const MOOD_EMOJI: Record<string, string> = {
  happy: "😊",
  good: "😊",
  fine: "🙂",
  calm: "😌",
  okay: "🙂",
  ok: "🙂",
  tired: "😴",
  sad: "😢",
  lonely: "🥺",
  anxious: "😟",
  worried: "😟",
  unwell: "🤒",
  pain: "😣",
};
const moodEmoji = (m: string | null) =>
  MOOD_EMOJI[(m ?? "").toLowerCase().split(/\s/)[0] ?? ""] ?? "💬";

function relTime(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

const DOT: Record<string, string> = {
  low: "bg-success",
  med: "bg-warning",
  high: "bg-destructive",
};

function Dashboard() {
  const [rows, setRows] = useState<Checkin[]>([]);
  const [status, setStatus] = useState("idle");
  const [flashId, setFlashId] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setOrigin(window.location.origin);
    const t = setInterval(() => setNow(Date.now()), 30000);
    void supabase
      .from("checkins")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(7)
      .then(({ data }) => data && setRows(data));
    void supabase
      .from("call_status")
      .select("status")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data }) => data && setStatus(data.status));
    const ch = supabase
      .channel(`teman-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "checkins" }, (p) => {
        const row = p.new as Checkin;
        setRows((r) => [row, ...r.filter((x) => x.id !== row.id)].slice(0, 7));
        setFlashId(row.id);
        setNow(Date.now());
      })
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "call_status", filter: "id=eq.1" },
        (p) => {
          setStatus((p.new as { status: string }).status);
        },
      )
      .subscribe();
    return () => {
      clearInterval(t);
      void supabase.removeChannel(ch);
    };
  }, []);

  const latest = rows[0];
  const elder = Object.values(LANGS).find((l) => l.elder_name === latest?.elder_name) ?? LANGS.en;
  const urgent = latest?.urgency === "high";
  const dizzy = hasDizzinessPattern(rows);
  // Editor previews sit behind sign-in; outside callers need the public dev host.
  const publicOrigin = origin.replace(
    /^https:\/\/id-preview--([^.]+)\./,
    "https://project--$1-dev.",
  );
  const endpoint = `${publicOrigin}/api/public/log-checkin`;

  return (
    <div className="teman-demo min-h-screen bg-background">
      <TemanHeader />
      {urgent && (
        <div className="bg-destructive px-10 py-5 text-destructive-foreground">
          <p className="text-3xl font-extrabold">
            🚨 Urgent: {latest.elder_name ?? elder.elder_name} needs attention
          </p>
          {latest.summary_en && <p className="mt-1 text-xl">{latest.summary_en}</p>}
          <Button asChild variant="secondary" className="mt-4 h-auto whitespace-normal text-base">
            <Link
              to="/handover"
              search={{
                patient: latest.elder_name ?? elder.elder_name,
                reason: latest.summary_en ?? "",
                ...DEMO_APPOINTMENT,
              }}
            >
              Arrange family escort with family →
            </Link>
          </Button>
        </div>
      )}
      <div className="demo-content">
        {dizzy && (
          <section className="dizziness-hero" aria-label="Dizziness insight">
            <div>
              <p className="insight-label">
                <AlertTriangle size={20} /> Teman notices · {latest?.elder_name ?? elder.elder_name}
              </p>
              <h1>Dizziness reported 3 days in a row</h1>
              <p>Consider a GP visit</p>
            </div>
            <Button asChild className="insight-action">
              <Link
                to="/handover"
                search={{
                  patient: latest?.elder_name ?? elder.elder_name,
                  reason: "Dizziness reported 3 days in a row — consider a GP visit",
                  ...DEMO_APPOINTMENT,
                }}
              >
                Arrange GP visit with family →
              </Link>
            </Button>
          </section>
        )}
        <div className="dashboard-heading">
          <h2>Caregiver view</h2>
          <CallPill status={status} />
        </div>
        <div className="dashboard-overview">
          <section className="demo-card elder-profile">
            <div className="flex items-center gap-5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary text-3xl">
                👵
              </div>
              <div>
                <h2 className="elder-name">{elder.elder_name}</h2>
                <span className="elder-age">{elder.age} years</span>
                <p className="text-base text-muted-foreground">Speaks {elder.label}</p>
              </div>
            </div>
            <p className="mt-4 text-base text-muted-foreground">
              💊 {elder.medication[0]?.toUpperCase()}
              {elder.medication.slice(1)}, daily
            </p>
          </section>

          <section
            key={latest?.id}
            className={`demo-card latest-checkin ${flashId && flashId === latest?.id ? "animate-flash" : ""}`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">Latest check-in</h2>
              {latest && (
                <span className="text-sm text-muted-foreground">
                  {relTime(latest.created_at, now)} · {latest.language}
                </span>
              )}
            </div>
            {latest ? (
              <>
                <div className="checkin-stats">
                  <Stat
                    label="Medication"
                    value={
                      latest.meds_taken == null ? "—" : latest.meds_taken ? "✅ Taken" : "❌ Missed"
                    }
                  />
                  <Stat label="Mood" value={`${moodEmoji(latest.mood)} ${latest.mood ?? "—"}`} />
                  <Stat label="Symptoms" value={latest.symptoms || "None"} />
                </div>
                <p className="mt-4 text-xl leading-relaxed">{latest.summary_en}</p>
              </>
            ) : (
              <p className="mt-5 text-xl text-muted-foreground">No check-ins yet.</p>
            )}
          </section>
          <FamilyPlanCard />
        </div>

        <CaregiverQuestions key={elder.elder_name} defaultElder={elder.elder_name} />

        <section className="qr-section">
          <div>
            <h2>Try a check-in call</h2>
            <p className="mt-2 text-lg text-muted-foreground">
              Daily voice check-ins in English, 华语, Melayu & தமிழ்
            </p>
          </div>
          <div className="english-qr">
            {origin && (
              <QRCodeSVG
                value={`${origin}/call?lang=en`}
                size={210}
                fgColor="currentColor"
                bgColor="transparent"
                className="text-foreground"
              />
            )}
            <div>
              <h3>English</h3>
              <p>Scan to answer as Uncle Lim</p>
            </div>
          </div>
        </section>
        <Collapsible className="other-languages">
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              className="h-auto w-full justify-between whitespace-normal text-left"
            >
              Also available in 华语 · Melayu · தமிழ் <ChevronDown size={18} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="other-qr-grid">
            {LANG_CODES.filter((code) => code !== "en").map((code) => (
              <div key={code} className="language-qr">
                {origin && (
                  <QRCodeSVG
                    value={`${origin}/call?lang=${code}`}
                    size={170}
                    fgColor="currentColor"
                    bgColor="transparent"
                    className="text-foreground"
                  />
                )}
                <h3>{LANGS[code].native}</h3>
                <p>Answer as {LANGS[code].elder_name}</p>
              </div>
            ))}
          </CollapsibleContent>
        </Collapsible>
        <section className="checkin-history">
          <h2>Last 7 check-ins</h2>
          <ol className="mt-5 space-y-3">
            {rows.map((r) => (
              <li key={r.id} className="history-row">
                <span className={`h-4 w-4 rounded-full ${DOT[r.urgency ?? "low"] ?? "bg-muted"}`} />
                <span className="text-muted-foreground">
                  {new Date(r.created_at).toLocaleDateString(undefined, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </span>
                <span className="truncate font-semibold">{r.elder_name}</span>
                <span className="truncate">
                  {r.meds_taken === false ? "❌ " : ""}
                  {r.symptoms && r.symptoms !== "None"
                    ? r.symptoms
                    : `${moodEmoji(r.mood)} feeling ${r.mood ?? "okay"}`}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <Collapsible className="mt-10 rounded-2xl border bg-card px-6 py-4">
          <CollapsibleTrigger className="text-lg font-semibold text-muted-foreground">
            ⚙️ Setup
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-3 space-y-2">
            <p className="text-muted-foreground">
              Check-in webhook URL (POST JSON) for your ElevenLabs agent tool:
            </p>
            <div className="flex items-center gap-3">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-muted px-4 py-2">
                {endpoint}
              </code>
              <Button
                onClick={() => {
                  void navigator.clipboard.writeText(endpoint);
                  toast.success("Copied");
                }}
                className="shrink-0"
              >
                <Copy className="h-4 w-4" /> Copy
              </Button>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="checkin-stat">
      <p className="text-base text-muted-foreground">{label}</p>
      <p className="mt-1 font-bold">{value}</p>
    </div>
  );
}

function CallPill({ status }: { status: string }) {
  if (status === "live")
    return (
      <span className="flex items-center gap-3 rounded-full bg-success px-4 py-2 text-base font-bold text-success-foreground">
        <span className="h-3 w-3 animate-ping rounded-full bg-success-foreground" /> On call with
        Teman
      </span>
    );
  return (
    <span className="rounded-full bg-muted px-4 py-2 text-base font-semibold text-muted-foreground">
      {status === "ended" ? "Call ended" : "Idle"}
    </span>
  );
}
