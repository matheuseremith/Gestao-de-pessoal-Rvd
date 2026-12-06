import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/rvd-workspace";
import { rvdQuery } from "@/lib/rvd-query";
import { workspaceSearch } from "@/lib/rvd-search";
import { AccessError } from "@/components/rvd-access-error";
export const Route = createFileRoute("/_authenticated/escala")({
  validateSearch: workspaceSearch,
  loaderDeps: ({ search }) => ({ month: search.month || "2026-12" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(rvdQuery(deps.month));
  },
  head: () => ({
    meta: [
      { title: "Escala de trabalho | Rio Verde" },
      {
        name: "description",
        content: "Escala mensal editável com regimes, horários e alertas de folgas.",
      },
      { property: "og:title", content: "Escala de trabalho | Rio Verde" },
      {
        property: "og:description",
        content: "Escala mensal editável com regimes, horários e alertas de folgas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Workspace view="schedule" />,
  errorComponent: AccessError,
  notFoundComponent: () => <div className="page-content">Página não encontrada.</div>,
});
