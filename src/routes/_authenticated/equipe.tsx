import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/rvd-workspace";
import { rvdQuery } from "@/lib/rvd-query";
import { workspaceSearch } from "@/lib/rvd-search";
import { AccessError } from "@/components/rvd-access-error";
export const Route = createFileRoute("/_authenticated/equipe")({
  validateSearch: workspaceSearch,
  loaderDeps: ({ search }) => ({ month: search.month || "2026-12" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(rvdQuery(deps.month));
  },
  head: () => ({
    meta: [
      { title: "Colaboradores | Rio Verde" },
      {
        name: "description",
        content: "Cadastro de colaboradores e horários oficiais do Restaurante Rio Verde.",
      },
      { property: "og:title", content: "Colaboradores | Rio Verde" },
      {
        property: "og:description",
        content: "Cadastro de colaboradores e horários oficiais do Restaurante Rio Verde.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Workspace view="team" />,
  errorComponent: AccessError,
  notFoundComponent: () => <div className="page-content">Página não encontrada.</div>,
});
