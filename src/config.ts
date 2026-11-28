// Paste your ElevenLabs agent ID here, or set VITE_ELEVENLABS_AGENT_ID.
export const AGENT_ID = "agent_3301m8gyaktdeffrh9jqtpwx5v8p";
export const ELEVENLABS_AGENT_ID: string =
  (import.meta.env["VITE_ELEVENLABS_AGENT_ID"] as string | undefined) || AGENT_ID;
export const ELDER = {
  name: "Ah Ma",
  age: 78,
  language: "Mandarin",
  medication: "blood pressure pills",
};
