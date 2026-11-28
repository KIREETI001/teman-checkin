import { createFileRoute } from "@tanstack/react-router";
import { hasDizzinessPattern, normalizeCheckin } from "@/lib/checkin";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export const Route = createFileRoute("/api/public/log-checkin")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        let body: Record<string, unknown> = {};
        try {
          body = (await request.json()) as Record<string, unknown>;
        } catch {
          return Response.json(
            { ok: false, message: "Invalid JSON", alert_sent: false },
            { status: 400, headers: CORS },
          );
        }
        const row = normalizeCheckin(body);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("checkins").insert(row);
        if (error) {
          console.error("log-checkin insert failed", error);
          return Response.json(
            { ok: false, message: "Could not save check-in", alert_sent: false },
            { status: 500, headers: CORS },
          );
        }
        let alertSent = false;
        if (row.urgency === "med" || row.urgency === "high") {
          const token = process.env["TELEGRAM_BOT_TOKEN"];
          const chatIds = (process.env["TELEGRAM_CHAT_ID"] ?? "")
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean);
          if (token && chatIds.length) {
            let text =
              row.urgency === "high"
                ? `🚨 Teman alert — ${row.elder_name}: ${row.summary_en ?? ""}\nOpen Teman: https://teman-checkin.lovable.app/`
                : `⚠️ Teman — ${row.elder_name}: ${row.summary_en ?? ""}`;
            if (row.urgency === "med") {
              try {
                const { data, error: trendError } = await supabaseAdmin
                  .from("checkins")
                  .select("symptoms")
                  .eq("elder_name", row.elder_name)
                  .order("created_at", { ascending: false })
                  .limit(5);
                if (trendError) console.error("Telegram alert trend lookup failed");
                else if (hasDizzinessPattern(data ?? [])) {
                  text +=
                    "\nThis is the 3rd day in a row. Consider a GP visit: https://teman-checkin.lovable.app/";
                }
              } catch {
                console.error("Telegram alert trend lookup failed");
              }
            }
            for (const chatId of chatIds) {
              try {
                const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ chat_id: chatId, text }),
                  signal: AbortSignal.timeout(10_000),
                });
                const result = (await response.json()) as { ok?: boolean };
                if (response.ok && result.ok === true) alertSent = true;
                else console.error("Telegram alert rejected", { status: response.status });
              } catch {
                // Do not log the exception: fetch errors can contain the bot-token URL.
                console.error("Telegram alert send failed");
              }
            }
          } else {
            console.error("Telegram alert skipped: required secrets are missing");
          }
        }
        return Response.json(
          { ok: true, message: "Check-in logged", alert_sent: alertSent },
          { headers: CORS },
        );
      },
    },
  },
});
