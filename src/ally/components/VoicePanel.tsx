import { useEffect, useRef, useState } from "react";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { Mic, MicOff, AudioLines, ArrowUpRight, CircleStop, LoaderCircle } from "lucide-react";
import { api } from "../lib/api";

interface Props {
  patientLabel: string;
  enabled: boolean;
  onRefresh: () => void;
}

export default function VoicePanel(props: Props) {
  return (
    <ConversationProvider>
      <VoiceControls {...props} />
    </ConversationProvider>
  );
}

function VoiceControls({ enabled, onRefresh, patientLabel }: Props) {
  const [messages, setMessages] = useState<{ role: string; text: string }[]>([]);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conversation = useConversation({
    onMessage: (message) => {
      setMessages((current) => [
        ...current.slice(-7),
        { role: message.source === "user" ? "You" : "ALLY", text: message.message },
      ]);
      onRefresh();
    },
    onError: () =>
      setError("Voice connection interrupted. Please try again, or use the typed request below."),
    onDisconnect: () => {
      if (timer.current) clearTimeout(timer.current);
      onRefresh();
    },
  });
  const connected = conversation.status === "connected";
  const connecting = starting || conversation.status === "connecting";
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      void conversation.endSession();
    },
    [],
  );
  useEffect(() => {
    if (!enabled && connected) void conversation.endSession();
  }, [enabled, connected]);

  async function start() {
    setError("");
    setStarting(true);
    try {
      const session = await api.createVoiceSession();
      await conversation.startSession({
        conversationToken: session.conversationToken,
        connectionType: "webrtc",
        dynamicVariables: session.dynamicVariables,
      });
      timer.current = setTimeout(
        () => {
          void conversation.endSession();
        },
        Math.min(300_000, Math.max(0, Date.parse(session.expiresAt) - Date.now())),
      );
    } catch {
      setError("Could not start voice. Check microphone permission and the ElevenLabs connection.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <section className="voice-card" aria-labelledby="voice-title">
      <div className="section-top">
        <span className="eyebrow">
          <AudioLines size={15} /> YOUR CARE COPILOT
        </span>
        <span className="voice-provider">Powered by ElevenLabs</span>
      </div>
      <div className="voice-content">
        <div className={"voice-orb " + (connected ? "is-active" : "")} aria-hidden="true">
          <div className="orb-inner">
            <AudioLines size={42} strokeWidth={1.2} />
          </div>
        </div>
        <h2 id="voice-title">Let's talk it through.</h2>
        <p>
          Say what needs to happen.
          <br />
          ALLY helps turn it into a clear family plan.
        </p>
        <div className="voice-wave" aria-hidden="true">
          {[12, 20, 32, 18, 42, 29, 50, 34, 23, 42, 54, 28, 18, 36, 24, 13, 27, 18, 11].map(
            (height, i) => (
              <span
                key={i}
                style={{
                  height,
                  animationDelay: `${i * 60}ms`,
                  animationPlayState: connected ? "running" : "paused",
                }}
              />
            ),
          )}
        </div>
        <button
          className="button button-light voice-button"
          disabled={!enabled || connecting}
          onClick={() => (connected ? void conversation.endSession() : void start())}
        >
          {connecting ? (
            <LoaderCircle size={17} className="spin" />
          ) : connected ? (
            <CircleStop size={18} />
          ) : (
            <Mic size={18} />
          )}
          {connecting ? "Connecting…" : connected ? "End conversation" : "Start conversation"}
          {!connected && !connecting && <ArrowUpRight size={16} />}
        </button>
        <span className="voice-hint">
          {connected
            ? conversation.isSpeaking
              ? "ALLY is speaking · you can interrupt"
              : "Listening · speak naturally"
            : enabled
              ? "Microphone access required · up to 5 minutes"
              : "Confirm an appointment and connect the backend to start voice"}
        </span>
      </div>
      {error && (
        <p className="voice-error" role="alert">
          <MicOff size={15} />
          {error}
        </p>
      )}
      {messages.length > 0 && (
        <div className="transcript" aria-live="polite">
          {messages.map((message, index) => (
            <p key={index}>
              <strong>{message.role}</strong>
              {message.text}
            </p>
          ))}
        </div>
      )}
      <div className="voice-example">
        <span>TRY SAYING</span>
        <p>“Ask Ben to accompany {patientLabel} on Monday, from nine to eleven.”</p>
      </div>
    </section>
  );
}
