import { Link, type ErrorComponentProps } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
export function AccessError({ error }: ErrorComponentProps) {
  const message = error instanceof Error ? error.message : "Não foi possível carregar o painel.";
  return (
    <main className="page-content">
      <div className="panel p-8 max-w-xl">
        <ShieldCheck className="text-primary mb-4" />
        <h1 className="text-lg font-semibold">Acesso ao painel</h1>
        <p className="text-sm text-muted-foreground mt-3">
          {message.includes("Unauthorized") ? "Entre para consultar os dados da equipe." : message}
        </p>
        <Button asChild className="mt-5">
          <Link to="/auth">Entrar com outro e-mail</Link>
        </Button>
      </div>
    </main>
  );
}
