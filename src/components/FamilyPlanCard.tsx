import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Users } from "lucide-react";
import type { AllyState } from "@/ally/contracts";
import { getSession } from "@/ally/lib/demo-session";
import { api } from "@/ally/lib/api";
import { calendarSummary, familyPlanSummary } from "@/lib/family-plan";
import { Button } from "@/components/ui/button";

export function FamilyPlanCard() {
  const [state, setState] = useState<AllyState | null>(null);
  useEffect(() => {
    let active = true;
    let fetching = false;
    async function refresh() {
      if (fetching) return;
      fetching = true;
      try {
        const next = getSession() ? await api.getState() : null;
        if (active) setState(next);
      } catch {
        if (active) setState(null);
      } finally {
        fetching = false;
      }
    }
    void refresh();
    const interval = setInterval(() => void refresh(), 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);
  return (
    <section className="demo-card family-summary" aria-label="Family plan">
      <h2>
        <Users size={22} /> Family plan
      </h2>
      <p className="family-status" role="status">
        {familyPlanSummary(state)}
      </p>
      <p className="text-muted-foreground">{calendarSummary(state)}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">Family plan by ALLY</span>
        <Button asChild variant="outline">
          <Link to="/handover">View plan →</Link>
        </Button>
      </div>
    </section>
  );
}
