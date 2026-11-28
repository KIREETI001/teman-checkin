import { createFileRoute } from "@tanstack/react-router";
import { ConversationProvider } from "@elevenlabs/react";
import AllyApp from "@/ally/AllyApp";
import "@/ally/ally.css";
import { TemanHeader } from "@/components/TemanHeader";
import { CheckinEvidence } from "@/components/CheckinEvidence";
import { handoverSearch } from "@/lib/family-plan";

export const Route = createFileRoute("/handover")({
  ssr: false,
  validateSearch: handoverSearch,
  head: () => ({
    meta: [
      { title: "Family plan — Teman" },
      {
        name: "description",
        content: "Arrange appointment accompaniment and coordinate a family handover with ALLY.",
      },
      { property: "og:title", content: "Family plan — Teman" },
      {
        property: "og:description",
        content: "Arrange appointment accompaniment and coordinate a family handover with ALLY.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HandoverPage,
});

function HandoverPage() {
  const search = Route.useSearch();
  const { patient, reason } = search;
  return (
    <ConversationProvider>
      <div className="teman-demo">
        <TemanHeader family />
        <div className="demo-content handover-evidence">
          <CheckinEvidence {...(patient ? { patient } : {})} {...(reason ? { reason } : {})} />
        </div>
        <div className="ally-root">
          <AllyApp {...search} />
        </div>
      </div>
    </ConversationProvider>
  );
}
