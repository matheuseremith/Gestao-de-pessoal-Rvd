import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/rvd-workspace";
import { rvdQuery } from "@/lib/rvd-query";
import { workspaceSearch } from "@/lib/rvd-search";
import { AccessError } from "@/components/rvd-access-error";
export const Route = createFileRoute("/_authenticated/impressao")({
  validateSearch: workspaceSearch,
  loaderDeps: ({ search }) => ({ month: search.month || "2026-12" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(rvdQuery(deps.month));
  },
  head: () => ({
    meta: [
      { title: "Impressão da escala | Rio Verde" },
      {
        name: "description",
        content: "Impressão da escala do Restaurante Rio Verde organizada por setor.",
      },
      { property: "og:title", content: "Impressão da escala | Rio Verde" },
      {
        property: "og:description",
        content: "Impressão da escala do Restaurante Rio Verde organizada por setor.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Workspace view="print" />,
  errorComponent: AccessError,
  notFoundComponent: () => <div className="page-content">Página não encontrada.</div>,
});
