// Paste your ElevenLabs agent ID here, or set VITE_ELEVENLABS_AGENT_ID.
export const AGENT_ID = "REPLACE_WITH_AGENT_ID";
export const ELEVENLABS_AGENT_ID: string =
  (import.meta.env["VITE_ELEVENLABS_AGENT_ID"] as string | undefined) || AGENT_ID;
export const ELDER = {
  name: "Ah Ma",
  age: 78,
  language: "Mandarin",
  medication: "blood pressure pills",
};
