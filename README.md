# Teman Checkin

Build "Teman" — a voice check-in app for elderly parents in Singapore (hackathon demo, ElevenLabs track). Use the backend (database + edge functions + realtime). Install @elevenlabs/react and qrcode.react. Clean, warm UI (soft teal/cream palette), large type. /call is mobile-first; / (dashboard) is desktop/projector-first.

DATABASE (enable Realtime on both tables; permissive public read/write policies are fine for this demo, no auth):
- checkins: id uuid pk default gen_random_uuid(), created_at timestamptz default now(), elder_name text, meds_taken boolean, mood text, symptoms text, urgency text check (urgency in ('low','med','high')), summary_en text, language text
- call_status: id int pk (single row id=1), status text ('idle'|'live'|'ended'), updated_at timestamptz default now(). Seed row id=1 status 'idle'.
- Seed checkins with 5 past rows for elder "Ah Ma", one per day over the last 5 days: days 1-2 low urgency, feeling fine, meds taken; days 3-5 symptoms "slight dizziness in the morning", urgency 'med', and one of those with meds_taken false. language 'Mandarin'.

EDGE FUNCTION "log-checkin" (public: verify_jwt = false, CORS enabled for all origins, handle OPTIONS):
- POST JSON {elder_name, meds_taken, mood, symptoms, urgency, summary_en, language}. Coerce meds_taken from "true"/"false" strings to boolean; default elder_name to "Ah Ma"; normalise urgency to low/med/high (default 'low').
- Insert into checkins using the service role key, return 200 {ok:true, message:"Check-in logged"}.
- If urgency == 'high' and secrets TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID both exist, send a Telegram message: "🚨 Teman alert: {elder_name} — {summary_en}". Wrap in try/catch; never fail the request if Telegram fails or secrets are missing.

ROUTE /call (opened on a judge's phone):
- Full-screen fake incoming call: circular avatar, "Teman", subtitle "Daily check-in call", pulsing ring animation, big green Answer and red Decline buttons.
- On Answer: await navigator.mediaDevices.getUserMedia({audio:true}), then use the useConversation hook from @elevenlabs/react and call startSession({ agentId: import.meta.env.VITE_ELEVENLABS_AGENT_ID, connectionType: "webrtc", dynamicVariables: { elder_name: "Ah Ma", medication: "blood pressure pills" } }).
- Put the agent ID in a single config file src/config.ts that reads import.meta.env.VITE_ELEVENLABS_AGENT_ID with a fallback constant AGENT_ID = "REPLACE_WITH_AGENT_ID" so I can paste it in easily.
- In-call screen: elapsed timer, animated waveform/orb that pulses when conversation.isSpeaking, status text ("Teman is speaking…" / "Listening…"), red End Call button (endSession).
- Update call_status row id=1 to 'live' on connect and 'ended' on disconnect/end. Show a friendly error toast if mic permission is denied or the session fails.

ROUTE / (caregiver dashboard, shown on projector):
- Header "Teman — Caregiver view" with tagline "Daily voice check-ins in your parent's language".
- Elder profile card: Ah Ma, 78, speaks Mandarin, blood pressure pills daily.
- Live call pill subscribed via realtime to call_status: grey "Idle" / pulsing green "On call with Teman" / "Call ended".
- "Latest check-in" card from the newest checkins row (realtime subscription on INSERT): meds ✅/❌, mood with emoji, symptoms, summary_en, language, relative timestamp. Animate/highlight when a new row arrives.
- Full-width red banner "🚨 Urgent: Ah Ma needs attention" + summary when the newest row's urgency = 'high'.
- Trend card: last 7 check-ins as a compact timeline with urgency colour dots; if 'dizz' appears in symptoms of 3+ of the last 5 rows, show amber insight "Dizziness reported 3 days in a row — consider a GP visit".
- QR code (qrcode.react) pointing to window.location.origin + "/call", labelled "Scan to answer as Ah Ma".
- Show the full public URL of the log-checkin edge function in a small collapsible "Setup" panel at the bottom of the dashboard so I can copy it into ElevenLabs.

No other API keys in the frontend. Keep everything working end to end; I will paste the ElevenLabs agent ID afterwards.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://teman-checkin.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/9b20fd6c-2416-49cc-bf53-6d687753a38e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
