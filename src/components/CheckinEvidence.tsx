import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Evidence = { id: string; created_at: string; urgency: string | null; symptoms: string | null };
const dot: Record<string, string> = {
  low: "bg-success",
  med: "bg-warning",
  high: "bg-destructive",
};

export function CheckinEvidence({ patient, reason }: { patient?: string; reason?: string }) {
  const [rows, setRows] = useState<Evidence[]>([]);
  const [loading, setLoading] = useState(Boolean(patient));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setRows([]);
    setFailed(false);
    if (!patient) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void supabase
      .from("checkins")
      .select("id,created_at,urgency,symptoms")
      .eq("elder_name", patient)
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data, error }) => {
        if (active) {
          setRows(data ?? []);
          setFailed(Boolean(error));
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [patient]);
  return (
    <section className="demo-card evidence-card" aria-label="Why you're here">
      <div>
        <p className="evidence-label">
          Why you're here <span>Family plan by ALLY</span>
        </p>
        <h1>{patient || "Family plan"}</h1>
        <p className="evidence-reason">{reason || "Arrange support for the next appointment."}</p>
      </div>
      <div className="evidence-trend">
        <p>Last 5 check-ins</p>
        <div className="flex items-center gap-3" aria-label="Check-in urgency trend">
          {Array.from({ length: 5 }, (_, i) => {
            const row = [...rows].reverse()[i];
            const label = row
              ? `${new Date(row.created_at).toLocaleDateString("en-SG")}: ${row.urgency || "unknown"} urgency, ${row.symptoms || "no symptoms"}`
              : "No check-in";
            return (
              <span
                key={row?.id ?? i}
                className={`h-6 w-6 rounded-full ${row ? (dot[row.urgency ?? ""] ?? "bg-muted") : "bg-muted"}`}
                title={label}
                aria-label={label}
              />
            );
          })}
        </div>
        <p className="text-sm text-muted-foreground">
          {loading
            ? "Loading evidence…"
            : failed
              ? "Evidence unavailable"
              : rows.length
                ? "Oldest → latest"
                : "No check-ins yet"}
        </p>
      </div>
    </section>
  );
}
