import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/ally/$")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { forwardAllyRequest } = await import("@/lib/ally-proxy.server");
        return forwardAllyRequest(request);
      },
      POST: async ({ request }) => {
        const { forwardAllyRequest } = await import("@/lib/ally-proxy.server");
        return forwardAllyRequest(request);
      },
      OPTIONS: async ({ request }) => {
        const { forwardAllyRequest } = await import("@/lib/ally-proxy.server");
        return forwardAllyRequest(request);
      },
    },
  },
});
