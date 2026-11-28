import { createFileRoute } from "@tanstack/react-router";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Phone, PhoneOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_LANG, ELEVENLABS_AGENT_ID, LANGS, isLangCode, type LangCode } from "@/config";

export const Route = createFileRoute("/call")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { lang: LangCode } => ({
    lang: isLangCode(search["lang"]) ? search["lang"] : DEFAULT_LANG,
  }),
  head: () => ({ meta: [{ title: "Teman is calling…" }, { name: "description", content: "Answer your daily Teman check-in call." }, { property: "og:title", content: "Teman is calling…" }, { property: "og:description", content: "Answer your daily Teman check-in call." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: CallRoute,
});

async function setCallStatus(status: "idle" | "live" | "ended") {
  await supabase.from("call_status").update({ status, updated_at: new Date().toISOString() }).eq("id", 1);
}

function fmt(s: number) {
  return `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;
}

function CallRoute() {
  return (
    <ConversationProvider>
      <CallPage />
    </ConversationProvider>
  );
}

function CallPage() {
  const { lang } = Route.useSearch();
  const elder = LANGS[lang];
  const [phase, setPhase] = useState<"ringing" | "connecting" | "incall" | "ended">("ringing");
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef<number | null>(null);

  const conversation = useConversation({
    onConnect: () => {
      setPhase("incall");
      startedAt.current = Date.now();
      void setCallStatus("live");
    },
    onDisconnect: () => {
      setPhase("ended");
      void setCallStatus("ended");
    },
    onError: (e) => {
      console.error(e);
      toast.error("The call had a problem. Please try again.");
    },
  });

  useEffect(() => {
    if (phase !== "incall") return;
    const t = setInterval(() => {
      if (startedAt.current) setElapsed(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 500);
    return () => clearInterval(t);
  }, [phase]);

  const answer = useCallback(async () => {
    setPhase("connecting");
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error("Microphone access is needed to talk with Teman. Please allow it and try again.");
      setPhase("ringing");
      return;
    }
    if (!ELEVENLABS_AGENT_ID || ELEVENLABS_AGENT_ID === "REPLACE_WITH_AGENT_ID") {
      toast.error("Teman isn't set up yet — the voice agent ID is missing.");
      setPhase("ringing");
      return;
    }
    try {
      await conversation.startSession({
        agentId: ELEVENLABS_AGENT_ID,
        connectionType: "webrtc",
        dynamicVariables: { elder_name: elder.elder_name, medication: elder.medication },
        overrides: { agent: { language: lang } },
      });
    } catch (e) {
      console.error(e);
      toast.error("Couldn't connect to Teman. Please try again.");
      setPhase("ringing");
    }
  }, [conversation, elder, lang]);

  const end = useCallback(async () => {
    await conversation.endSession();
    setPhase("ended");
    void setCallStatus("ended");
  }, [conversation]);

  const speaking = conversation.isSpeaking;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-between bg-call-bg px-6 py-14 text-primary-foreground">
      <div className="text-center">
        <span className="mb-4 inline-block rounded-full bg-primary/40 px-4 py-1 text-base font-semibold">{elder.native}</span>
        <p className="text-lg opacity-80">
          {phase === "ringing" && "Incoming call"}
          {phase === "connecting" && "Connecting…"}
          {phase === "incall" && fmt(elapsed)}
          {phase === "ended" && "Call ended"}
        </p>
        <h1 className="mt-2 text-5xl font-extrabold">Teman</h1>
        <p className="mt-2 text-xl opacity-80">Daily check-in call</p>
        <p className="mt-1 text-lg opacity-70">Calling {elder.elder_name}</p>
      </div>

      <div className="relative flex h-64 w-64 items-center justify-center">
        {phase === "ringing" && (
          <>
            <span className="absolute inset-6 rounded-full bg-primary animate-ring" />
            <span className="absolute inset-6 rounded-full bg-primary animate-ring [animation-delay:0.9s]" />
          </>
        )}
        {phase === "incall" && (
          <span
            className={`absolute rounded-full bg-primary/40 transition-all duration-300 ${speaking ? "inset-0 animate-pulse" : "inset-10"}`}
          />
        )}
        <div className="relative flex h-48 w-48 items-center justify-center rounded-full bg-primary text-7xl font-extrabold shadow-2xl">
          {phase === "incall" ? (
            <div className="flex h-20 items-center gap-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className={`h-full w-3 origin-center rounded-full bg-primary-foreground ${speaking ? "animate-wave" : "scale-y-[0.25]"}`}
                  style={{ animationDelay: `${i * 0.12}s` }}
                />
              ))}
            </div>
          ) : (
            "T"
          )}
        </div>
      </div>

      <div className="w-full max-w-sm text-center">
        {phase === "incall" && (
          <p className="mb-8 text-2xl font-semibold">{speaking ? "Teman is speaking…" : "Listening…"}</p>
        )}
        {(phase === "ringing" || phase === "connecting") && (
          <div className="flex justify-between px-4">
            <button
              onClick={() => setPhase("ended")}
              className="flex flex-col items-center gap-3 text-lg"
              aria-label="Decline"
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-destructive shadow-lg">
                <PhoneOff className="h-9 w-9" />
              </span>
              Decline
            </button>
            <button
              onClick={answer}
              disabled={phase === "connecting"}
              className="flex flex-col items-center gap-3 text-lg disabled:opacity-60"
              aria-label="Answer"
            >
              <span className="flex h-20 w-20 animate-bounce items-center justify-center rounded-full bg-success shadow-lg">
                <Phone className="h-9 w-9" />
              </span>
              Answer
            </button>
          </div>
        )}
        {phase === "incall" && (
          <button onClick={end} className="mx-auto flex flex-col items-center gap-3 text-lg" aria-label="End call">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-destructive shadow-lg">
              <PhoneOff className="h-9 w-9" />
            </span>
            End call
          </button>
        )}
        {phase === "ended" && (
          <button
            onClick={() => { setElapsed(0); setPhase("ringing"); }}
            className="rounded-full bg-primary px-8 py-4 text-xl font-bold"
          >
            Call again
          </button>
        )}
      </div>
    </main>
  );
}
