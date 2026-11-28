import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUp, LoaderCircle, MessageCircle, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { LANGS } from "@/config";
import { askCaregiverQuestion } from "@/lib/caregiver-questions.functions";
import type { CaregiverAnswer } from "@/lib/caregiver-questions";

const SUGGESTIONS = ["What has changed recently?", "Has medication been missed?", "What should I discuss with the GP?"];

export function CaregiverQuestions({ defaultElder }: { defaultElder: string }) {
  const [elderName, setElderName] = useState(defaultElder);
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [result, setResult] = useState<CaregiverAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const ask = useServerFn(askCaregiverQuestion);
  const names = [...new Set([defaultElder, ...Object.values(LANGS).map((elder) => elder.elder_name)])];

  async function submit(value = question) {
    const trimmed = value.trim();
    if (!trimmed || pending.current) return;
    pending.current = true;
    setQuestion(value); setBusy(true); setError(null);
    try {
      const answer = await ask({ data: { elderName, question: trimmed } });
      if (answer.error) setError(answer.error);
      else { setResult(answer); setAsked(trimmed); }
    } catch {
      setError("The answer couldn't be completed. Your question has been kept; please try again.");
    } finally { setBusy(false); pending.current = false; }
  }

  return (
    <section className="mt-6 border-y border-border py-6" aria-labelledby="caregiver-questions-heading">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="caregiver-questions-heading" className="flex items-center gap-3 text-2xl font-extrabold"><MessageCircle className="text-primary" /> Ask Teman</h2>
        <div className="flex items-center gap-3">
          <label id="question-elder-label" className="text-sm text-muted-foreground">About</label>
          <Select value={elderName} disabled={busy} onValueChange={(name) => { setElderName(name); setResult(null); setAsked(""); setError(null); }}>
            <SelectTrigger aria-labelledby="question-elder-label" className="w-44 bg-card text-base"><SelectValue /></SelectTrigger>
            <SelectContent>{names.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <form className="mt-4 flex items-end gap-3" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <div className="min-w-0 flex-1">
          <label htmlFor="caregiver-question" className="mb-2 block text-base font-semibold">Your question</label>
          <Textarea id="caregiver-question" value={question} maxLength={1000} disabled={busy} onChange={(event) => setQuestion(event.target.value)} placeholder={`How has ${elderName} been feeling?`} className="min-h-20 bg-card text-base md:text-base" />
        </div>
        <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={busy || !question.trim()} aria-label="Ask Teman" title="Ask Teman">
          {busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <ArrowUp />}
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((suggestion) => <Button key={suggestion} variant="ghost" disabled={busy} className="h-auto whitespace-normal text-left text-sm text-primary" onClick={() => void submit(suggestion)}><MessageCircle size={14} />{suggestion}</Button>)}
      </div>
      <div aria-live="polite" aria-busy={busy}>
        {busy && <p className="mt-4 text-muted-foreground" role="status">Reading {elderName}’s recent check-ins…</p>}
        {error && <p role="alert" className="mt-4 text-destructive">{error}</p>}
        {result && (
          <div className="mt-5 border-l-4 border-primary pl-5">
            <p className="text-sm font-bold text-primary">{elderName} · {result.checkinCount} recent check-ins</p>
            <p className="mt-2 font-bold">{asked}</p>
            <p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed">{result.answer}</p>
            {result.sources.length > 0 && <Collapsible className="mt-3">
              <CollapsibleTrigger asChild><Button variant="ghost" className="px-0 text-primary">Check-in evidence ({result.sources.length}) <ChevronDown size={16} /></Button></CollapsibleTrigger>
              <CollapsibleContent><ol className="mt-2 space-y-3">{result.sources.map((source) => <li key={source.id} className="border-t border-border pt-3 text-base">
                <p className="font-bold">{new Date(source.created_at).toLocaleString("en-SG", { timeZone: "Asia/Singapore", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                <p>{source.summary_en || source.symptoms || "No summary recorded"}</p>
                <p className="text-sm text-muted-foreground">Medication: {source.meds_taken == null ? "unknown" : source.meds_taken ? "taken" : "missed"} · Mood: {source.mood ?? "unknown"} · Symptoms: {source.symptoms ?? "unknown"}</p>
              </li>)}</ol></CollapsibleContent>
            </Collapsible>}
            <p className="mt-3 text-sm text-muted-foreground">AI-generated, based on reported check-ins—not a diagnosis. Confirm concerns with a clinician.</p>
          </div>
        )}
      </div>
    </section>
  );
}