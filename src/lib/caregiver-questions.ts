import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type QuestionCheckin = Database["public"]["Tables"]["checkins"]["Row"];
export const caregiverQuestionInput = z.object({
  elderName: z.string().trim().min(1).max(120),
  question: z.string().trim().min(1).max(1000),
});
export type CaregiverQuestionInput = z.infer<typeof caregiverQuestionInput>;
export type CaregiverAnswer = {
  answer: string;
  sources: QuestionCheckin[];
  checkinCount: number;
  error: string | null;
};

export const groundedAnswerSchema = z.object({
  answer: z.string().min(1).max(6000),
  source_ids: z.array(z.string()).max(30),
});

export function recentElderCheckins(rows: QuestionCheckin[], elderName: string) {
  return rows
    .filter((row) => row.elder_name === elderName)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 30);
}