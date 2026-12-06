import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/rvd-workspace";
import { rvdQuery } from "@/lib/rvd-query";
import { workspaceSearch } from "@/lib/rvd-search";
import { AccessError } from "@/components/rvd-access-error";
export const Route = createFileRoute("/_authenticated/lancamentos")({
  validateSearch: workspaceSearch,
  loaderDeps: ({ search }) => ({ month: search.month || "2026-12" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(rvdQuery(deps.month));
  },
  head: () => ({
    meta: [
      { title: "Lançamentos | Rio Verde" },
      {
        name: "description",
        content: "Registro de faltas, atestados, extras, gás e ocorrências da equipe.",
      },
      { property: "og:title", content: "Lançamentos | Rio Verde" },
      {
        property: "og:description",
        content: "Registro de faltas, atestados, extras, gás e ocorrências da equipe.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Workspace view="entries" />,
  errorComponent: AccessError,
  notFoundComponent: () => <div className="page-content">Página não encontrada.</div>,
});
