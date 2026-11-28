// Paste your ElevenLabs agent ID here, or set VITE_ELEVENLABS_AGENT_ID.
export const AGENT_ID = "agent_3301m8gyaktdeffrh9jqtpwx5v8p";
export const ELEVENLABS_AGENT_ID: string =
  (import.meta.env["VITE_ELEVENLABS_AGENT_ID"] as string | undefined) || AGENT_ID;

export type Elder = {
  label: string;
  native: string;
  elder_name: string;
  age: number;
  medication: string;
};

export const LANGS = {
  en: {
    label: "English",
    native: "English",
    elder_name: "Uncle Lim",
    age: 81,
    medication: "blood pressure pills",
  },
  zh: {
    label: "Mandarin",
    native: "华语",
    elder_name: "Ah Ma",
    age: 78,
    medication: "blood pressure pills",
  },
  ms: {
    label: "Malay",
    native: "Bahasa Melayu",
    elder_name: "Nenek Aminah",
    age: 76,
    medication: "diabetes medicine",
  },
  ta: {
    label: "Tamil",
    native: "தமிழ்",
    elder_name: "Paati Lakshmi",
    age: 80,
    medication: "heart medicine",
  },
} satisfies Record<string, Elder>;

export type LangCode = keyof typeof LANGS;
export const DEFAULT_LANG: LangCode = "en";
export const LANG_CODES = Object.keys(LANGS) as LangCode[];
export const isLangCode = (v: unknown): v is LangCode => typeof v === "string" && v in LANGS;

export const ALLY_API_BASE_URL =
  (import.meta.env["VITE_ALLY_API_BASE_URL"] as string | undefined) ||
  "https://dlulgizhsfebyatnwfim.supabase.co/functions/v1/ally-api";
