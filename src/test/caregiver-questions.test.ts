import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateResponse, PaymentRequiredError } from "@lovable.dev/ai-gateway";
import { answerCaregiverQuestion } from "@/lib/caregiver-questions.server";
import { caregiverQuestionInput, recentElderCheckins, type QuestionCheckin } from "@/lib/caregiver-questions";

vi.mock("@lovable.dev/ai-gateway", async (original) => ({
  ...await original<typeof import("@lovable.dev/ai-gateway")>(),
  generateResponse: vi.fn(),
}));
const generate = vi.mocked(generateResponse);
const input = { elderName: "Uncle Lim", question: "Has medication been missed?" };
function row(id: string, elderName = "Uncle Lim", symptoms: string | null = "slight dizziness in the morning"): QuestionCheckin {
  return { id, created_at: "2026-11-28T01:30:00Z", elder_name: elderName, meds_taken: false, mood: "fine", symptoms, urgency: "med", summary_en: "Missed pills and reported dizziness.", language: "English" };
}
function mockAnswer(answer = "One check-in reported missed medication.", sourceIds = ["lim-1"]) {
  // Mock only the consumed native response fields, without bypassing request typing.
  generate.mockImplementation(async () => JSON.parse(JSON.stringify({
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({ answer, source_ids: sourceIds }) }] }],
  })));
}
beforeEach(() => { vi.clearAllMocks(); vi.spyOn(console, "error").mockImplementation(() => {}); mockAnswer(); });
afterEach(() => vi.restoreAllMocks());

describe("Caregiver questions", () => {
  it("sends only the selected elder's records to AI Gateway", async () => {
    const result = await answerCaregiverQuestion(input, [row("lim-1"), row("private-other", "Ah Ma")]);
    const payload = generate.mock.calls[0]?.[0];
    expect(payload?.model).toBe("openai/gpt-6.1-terra");
    const context = JSON.parse(String(payload?.input));
    expect(context.elder_name).toBe("Uncle Lim");
    expect(context.checkins_newest_first.map((r: QuestionCheckin) => r.id)).toEqual(["lim-1"]);
    expect(result.checkinCount).toBe(1);
    expect(result.sources.map((r) => r.id)).toEqual(["lim-1"]);
  });
  it("bounds context to 30 newest check-ins for the elder", () => {
    const rows = Array.from({ length: 35 }, (_, index) => ({ ...row(String(index)), created_at: new Date(Date.UTC(2026, 10, 1 + index)).toISOString() }));
    const recent = recentElderCheckins([...rows, row("other", "Ah Ma")], "Uncle Lim");
    expect(recent).toHaveLength(30);
    expect(recent[0]?.id).toBe("34");
    expect(recent.at(-1)?.id).toBe("5");
  });
  it("reuses the dizziness rule for three of the latest five, not consecutive days", async () => {
    await answerCaregiverQuestion(input, [row("1"), row("2"), row("3"), row("4", "Uncle Lim", null), row("5", "Uncle Lim", null)]);
    const context = JSON.parse(String(generate.mock.calls[0]?.[0].input));
    expect(context.dizziness_in_three_of_latest_five).toBe(true);
    expect(context.timezone).toBe("Asia/Singapore");
  });
  it("does not count another elder's dizziness toward the selected elder", async () => {
    await answerCaregiverQuestion(input, [row("1"), row("2", "Ah Ma"), row("3", "Ah Ma")]);
    expect(JSON.parse(String(generate.mock.calls[0]?.[0].input)).dizziness_in_three_of_latest_five).toBe(false);
  });
  it("removes invented or other-elder citation IDs and duplicate citations", async () => {
    mockAnswer("Medication was missed.", ["lim-1", "lim-1", "invented", "other"]);
    const result = await answerCaregiverQuestion(input, [row("lim-1"), row("other", "Ah Ma")]);
    expect(result.sources.map((r) => r.id)).toEqual(["lim-1"]);
  });
  it("does not call the model when no check-ins exist for that elder", async () => {
    const result = await answerCaregiverQuestion(input, [row("other", "Ah Ma")]);
    expect(generate).not.toHaveBeenCalled();
    expect(result.checkinCount).toBe(0);
    expect(result.sources).toEqual([]);
    expect(result.error).toBeNull();
  });
  it("handles credit failure without replaying the request", async () => {
    generate.mockRejectedValue(new PaymentRequiredError("credits exhausted"));
    const result = await answerCaregiverQuestion(input, [row("lim-1")]);
    expect(result.error).toContain("add AI credits");
    expect(result.answer).toBe("");
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it("handles invalid model output safely", async () => {
    generate.mockImplementation(async () => JSON.parse('{"status":"completed","output":[{"type":"message","content":[{"type":"output_text","text":"not JSON"}]}]}'));
    const result = await answerCaregiverQuestion(input, [row("lim-1")]);
    expect(result.error).not.toBeNull();
    expect(result.sources).toEqual([]);
  });
  it("treats a provider refusal as final, without another model call", async () => {
    generate.mockImplementation(async () => JSON.parse('{"status":"completed","output":[{"type":"message","content":[{"type":"refusal","refusal":"refused"}]}]}'));
    const result = await answerCaregiverQuestion(input, [row("lim-1")]);
    expect(result.sources).toEqual([]);
    expect(result.error).toBeNull();
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it("rejects empty questions and enforces the 1000-character input bound", () => {
    expect(caregiverQuestionInput.safeParse({ ...input, question: " " }).success).toBe(false);
    expect(caregiverQuestionInput.safeParse({ ...input, question: "a".repeat(1001) }).success).toBe(false);
    expect(caregiverQuestionInput.parse({ ...input, question: "  How is he?  " }).question).toBe("How is he?");
  });
});