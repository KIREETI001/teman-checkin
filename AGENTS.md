<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Teman decisions
- Check-in webhook is a TanStack server route at /api/public/log-checkin (not a Supabase edge function): Cloud on TanStack forbids new edge functions.
- Payload normalisation and the dizziness rule live in src/lib/checkin.ts with tests in src/test/checkin.test.ts: keeps business rules testable.
- ElevenLabs agent ID lives only in src/config.ts (env VITE_ELEVENLABS_AGENT_ID overrides): single paste point.
- Languages and their demo elders live in LANGS in src/config.ts; /call picks one via ?lang= and passes overrides.agent.language: one source for all 4 languages.
- /call uses ssr: false and wraps useConversation in ConversationProvider: the SDK is browser-only and requires the provider.
- Demo tables (checkins, call_status) have public anon read/write by design: hackathon demo with no sign-in.
- ALLY lives under src/ally and calls ALLY_API_BASE_URL via fetch, defaulting to /api/public/ally; Teman forwards to the independent ALLY backend without duplicating its data or session logic.
- /handover is client-rendered with ConversationProvider, preserves ALLY's private hash bootstrap, and passes patient search prefill without replacing an existing appointment's patient.
- ALLY CSS is imported by /handover, scoped under .ally-root, and uses namespaced keyframes so navigation cannot restyle Teman.
- Caregiver and handover pages share TemanHeader and scoped demo styles; /call remains independent to preserve the phone-call experience.
- Handover search defaults initialize only the appointment form; an existing ALLY appointment remains authoritative to avoid replacing confirmed plans.
- Dashboard family status polls the existing ALLY session API every four seconds; no session or fetch failure shows no plan without creating or changing a session.
- The ALLY proxy uses a fixed upstream, passes only Content-Type and X-Demo-Session, and preserves raw upload bytes with a 30-second timeout; ALLY remains responsible for verifying demo credentials.
- Appointment display helpers format ISO support windows in Asia/Singapore and share local date/time formatting across family-plan views; presentation never alters stored timestamps.
- Caregiver questions use a public server function with a publishable, RLS-scoped read of at most 30 elder-specific check-ins; AI Gateway runs only in a server-only helper and cited IDs are restricted to those rows, keeping demo access and evidence boundaries intact.
