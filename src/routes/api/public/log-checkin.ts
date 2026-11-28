import { createFileRoute } from "@tanstack/react-router";
import { normalizeCheckin } from "@/lib/checkin";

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
          return Response.json({ ok: false, message: "Invalid JSON" }, { status: 400, headers: CORS });
        }
        const row = normalizeCheckin(body);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("checkins").insert(row);
        if (error) {
          console.error("log-checkin insert failed", error);
          return Response.json({ ok: false, message: "Could not save check-in" }, { status: 500, headers: CORS });
        }
        if (row.urgency === "high") {
          const token = process.env["TELEGRAM_BOT_TOKEN"];
          const chatId = process.env["TELEGRAM_CHAT_ID"];
          if (token && chatId) {
            try {
              await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ chat_id: chatId, text: `🚨 Teman alert: ${row.elder_name} — ${row.summary_en ?? ""}` }),
              });
            } catch (e) {
              console.error("Telegram alert failed", e);
            }
          }
        }
        return Response.json({ ok: true, message: "Check-in logged" }, { headers: CORS });
      },
    },
  },
});
