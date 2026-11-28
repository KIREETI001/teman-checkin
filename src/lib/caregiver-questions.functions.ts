import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { setResponseHeader } from "@tanstack/react-start/server";
import type { Database } from "@/integrations/supabase/types";
import { caregiverQuestionInput, type CaregiverAnswer } from "./caregiver-questions";

// Public reads match Teman's existing no-sign-in hackathon demo; never use the admin client.
export const askCaregiverQuestion = createServerFn({ method: "POST" })
  .inputValidator(caregiverQuestionInput)
  .handler(async ({ data }): Promise<CaregiverAnswer> => {
    setResponseHeader("Cache-Control", "no-store");
    try {
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
      const url = process.env["SUPABASE_URL"];
      if (!key || !url) throw new Error("Check-in service unavailable");
      const client = createClient<Database>(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        } },
      });
      const { data: rows, error } = await client.from("checkins")
        .select("id, created_at, elder_name, meds_taken, mood, symptoms, urgency, summary_en, language")
        .eq("elder_name", data.elderName)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw new Error("Check-in read failed");
      const { answerCaregiverQuestion } = await import("./caregiver-questions.server");
      return await answerCaregiverQuestion(data, rows ?? []);
    } catch {
      console.error("Caregiver check-in lookup failed");
      return { answer: "", sources: [], checkinCount: 0, error: "Recent check-ins couldn't be loaded. Your question has been kept; please try again." };
    }
  });