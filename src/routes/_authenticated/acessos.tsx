import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/rvd-workspace";
import { rvdQuery } from "@/lib/rvd-query";
import { workspaceSearch } from "@/lib/rvd-search";
import { AccessError } from "@/components/rvd-access-error";
export const Route = createFileRoute("/_authenticated/acessos")({
  validateSearch: workspaceSearch,
  loaderDeps: ({ search }) => ({ month: search.month || "2026-12" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(rvdQuery(deps.month));
  },
  head: () => ({
    meta: [
      { title: "Acessos da equipe | Rio Verde" },
      { name: "description", content: "Autorização de assistentes e conferência do gerente." },
      { property: "og:title", content: "Acessos da equipe | Rio Verde" },
      {
        property: "og:description",
        content: "Autorização de assistentes e conferência do gerente.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Workspace view="access" />,
  errorComponent: AccessError,
  notFoundComponent: () => <div className="page-content">Página não encontrada.</div>,
});
