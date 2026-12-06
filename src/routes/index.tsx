import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Suspense } from "react";
import { Workspace } from "@/components/rvd-workspace";
import { Dashboard } from "@/components/rvd-dashboard";
import { useSession } from "@/components/rvd-session";
import { AccessError } from "@/components/rvd-access-error";
import { workspaceSearch } from "@/lib/rvd-search";
export const Route = createFileRoute("/")({
  validateSearch: workspaceSearch,
  head: () => ({
    meta: [
      { title: "Visão geral | Rio Verde" },
      {
        name: "description",
        content: "Painel de acompanhamento da equipe, escalas e custos do Restaurante Rio Verde.",
      },
      { property: "og:title", content: "Visão geral | Rio Verde" },
      {
        property: "og:description",
        content: "Acompanhe faltas, atestados, extras, gás e a escala da equipe.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: AccessError,
});
function Index() {
  const { user, ready } = useSession();
  const navigate = useNavigate();
  if (ready && user)
    return (
      <Suspense
        fallback={
          <main className="page-content text-sm text-muted-foreground">Carregando painel...</main>
        }
      >
        <Workspace view="dashboard" />
      </Suspense>
    );
  return (
    <main className="page-content">
      <div className="mb-7">
        <h1 className="page-title">Visão geral</h1>
        <p className="subtitle">Restaurante Rio Verde · Gestão de equipe</p>
      </div>
      <Dashboard
        employees={[]}
        entries={[]}
        schedule={undefined}
        month="2026-12"
        onNew={() => void navigate({ to: "/auth" })}
        onEdit={() => {}}
        onReview={() => {}}
        manager={false}
        locked
      />
    </main>
  );
}
