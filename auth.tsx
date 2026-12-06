import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { UtensilsCrossed, ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: string } =>
    s["mode"] === "reset" ? { mode: "reset" } : {},
  head: () => ({
    meta: [
      { title: "Acesso da equipe | Rio Verde" },
      {
        name: "description",
        content: "Acesso seguro de gerente e assistentes ao painel do Restaurante Rio Verde.",
      },
      { property: "og:title", content: "Acesso da equipe | Rio Verde" },
      { property: "og:description", content: "Entre no painel de gestão da equipe Rio Verde." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Auth,
});
function Auth() {
  const { mode: searchMode } = Route.useSearch();
  const [mode, setMode] = useState(searchMode === "reset" ? "reset" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setMode("reset");
  }, []);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth?mode=reset`,
        });
        if (error) throw error;
        toast.success(
          "Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.",
        );
      } else if (mode === "reset") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        toast.success("Senha atualizada.");
        void navigate({ to: "/" });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (data.session) void navigate({ to: "/" });
        else toast.success("Confira seu e-mail para confirmar o cadastro antes de entrar.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        void navigate({ to: "/" });
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "Não foi possível entrar.";
      toast.error(
        message === "Invalid login credentials" ? "E-mail ou senha incorretos." : message,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-5 py-12">
      <div className="flex items-center gap-3 mb-9">
        <span className="brand-mark">
          <UtensilsCrossed size={21} />
        </span>
        <div>
          <div className="brand-name">
            rio verde<span className="text-primary">.</span>
          </div>
          <div className="brand-sub">Gestão de pessoas</div>
        </div>
      </div>
      <div className="panel w-full max-w-[400px] p-7">
        <span className="metric-icon mb-5">
          <LockKeyhole size={18} />
        </span>
        <h1 className="text-xl font-semibold">
          {mode === "signup"
            ? "Criar seu acesso"
            : mode === "forgot"
              ? "Recuperar senha"
              : mode === "reset"
                ? "Nova senha"
                : "Acesso à equipe"}
        </h1>
        <p className="text-xs text-muted-foreground mt-2 mb-6">
          Restaurante Rio Verde · Grupo Decio
        </p>
        <form onSubmit={submit} className="space-y-4">
          {mode !== "reset" && (
            <label className="form-field">
              E-mail
              <input
                type="email"
                required
                autoComplete="email"
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Seu e-mail autorizado"
              />
            </label>
          )}
          {mode !== "forgot" && (
            <label className="form-field">
              Senha
              <input
                type="password"
                required
                minLength={8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha"
              />
            </label>
          )}
          {mode === "login" && (
            <Button
              variant="link"
              type="button"
              className="h-auto p-0 text-xs"
              onClick={() => setMode("forgot")}
            >
              Esqueci minha senha
            </Button>
          )}
          <Button type="submit" className="w-full h-10" disabled={busy}>
            {busy
              ? "Aguarde..."
              : mode === "signup"
                ? "Criar acesso"
                : mode === "forgot"
                  ? "Enviar link"
                  : mode === "reset"
                    ? "Salvar senha"
                    : "Entrar"}
            <ArrowRight />
          </Button>
        </form>
        <div className="mt-5 text-center">
          <Button
            variant="link"
            className="text-xs"
            onClick={() => setMode(mode === "login" ? "signup" : "login")}
          >
            {mode === "login" ? "Primeiro acesso? Criar cadastro" : "Voltar para entrar"}
          </Button>
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mt-6">
        <Mail size={12} />
        Somente e-mails autorizados pelo gerente
      </div>
    </main>
  );
}
