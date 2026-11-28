import { createFileRoute, Link } from "@tanstack/react-router";
import { ConversationProvider } from "@elevenlabs/react";
import AllyApp from "@/ally/AllyApp";
import "@/ally/ally.css";

export const Route = createFileRoute("/handover")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { patient?: string; reason?: string } => ({
    ...(typeof search["patient"] === "string" ? { patient: search["patient"] } : {}),
    ...(typeof search["reason"] === "string" ? { reason: search["reason"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "ALLY Handover — Teman family care" },
      {
        name: "description",
        content: "Arrange appointment accompaniment and coordinate a family handover with ALLY.",
      },
      { property: "og:title", content: "ALLY Handover — Teman family care" },
      {
        property: "og:description",
        content: "Arrange appointment accompaniment and coordinate a family handover with ALLY.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;450;500;550;600;650;700&family=DM+Serif+Display:ital@0;1&display=swap",
      },
    ],
  }),
  component: HandoverPage,
});

function HandoverPage() {
  const { patient, reason } = Route.useSearch();
  return (
    <ConversationProvider>
      <div className="ally-root">
        <nav className="teman-handover-nav" aria-label="Teman navigation">
          <Link to="/">← Back to Teman</Link>
        </nav>
        {reason && <div className="teman-reason">From Teman: {reason}</div>}
        <AllyApp {...(patient ? { patient } : {})} />
      </div>
    </ConversationProvider>
  );
}
