import { createFileRoute } from "@tanstack/react-router";
import { ConveniencePage } from "@/components/rvd-convenience";
import { extraQuery } from "@/lib/rvd-extra-query";
import { currentMonth } from "@/lib/rvd-extra";
import { workspaceSearch } from "@/lib/rvd-search";
import { AccessError } from "@/components/rvd-access-error";
export const Route = createFileRoute("/_authenticated/conveniencia")({
  validateSearch: workspaceSearch,
  loaderDeps: ({ search }) => ({ month: search.month || currentMonth() }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(extraQuery(deps.month));
  },
  head: () => ({ meta: [{ title: "Vendas da conveniência | Rio Verde" }] }),
  component: ConveniencePage,
  errorComponent: AccessError,
  notFoundComponent: () => <div className="page-content">Página não encontrada.</div>,
});
