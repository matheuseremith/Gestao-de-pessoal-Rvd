import { Link, useLocation } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Users,
  Printer,
  ShieldCheck,
  UtensilsCrossed,
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  Leaf,
  Utensils,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "./rvd-session";
import { supabase } from "@/integrations/supabase/client";
const links = [
  { to: "/" as const, label: "Visão geral", icon: LayoutDashboard },
  { to: "/lancamentos" as const, label: "Lançamentos", icon: ClipboardList },
  { to: "/escala" as const, label: "Escala de trabalho", icon: CalendarDays },
  { to: "/equipe" as const, label: "Colaboradores", icon: Users },
  { to: "/refeicoes" as const, label: "Refeição interna", icon: Utensils },
  { to: "/conveniencia" as const, label: "Conveniência", icon: Store },
];
export function RvdShell({ children }: { children: ReactNode }) {
  const path = useLocation({ select: (l) => l.pathname });
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  if (path === "/auth") return <>{children}</>;
  return (
    <div>
      <aside className={`app-sidebar ${open ? "is-open" : ""}`}>
        <div className="brand">
          <span className="brand-mark">
            <UtensilsCrossed size={21} />
          </span>
          <div>
            <div className="brand-name">
              rio verde<span className="text-primary">.</span>
            </div>
            <div className="brand-sub">Gestão de pessoas</div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="mobile-menu"
            aria-label="Fechar menu"
            onClick={() => setOpen(false)}
          >
            <PanelLeftClose />
          </Button>
        </div>
        <div className="nav-label">Principal</div>
        <nav>
          {links.map((l) => (
            <Button
              key={l.to}
              asChild
              variant="ghost"
              className={`nav-item ${path === l.to ? "active" : ""}`}
            >
              <Link to={l.to} onClick={() => setOpen(false)}>
                <l.icon size={17} />
                {l.label}
              </Link>
            </Button>
          ))}
        </nav>
        <div className="nav-label mt-3">Organização</div>
        <nav>
          <Button
            asChild
            variant="ghost"
            className={`nav-item ${path === "/impressao" ? "active" : ""}`}
          >
            <Link to="/impressao" onClick={() => setOpen(false)}>
              <Printer />
              Impressão
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            className={`nav-item ${path === "/acessos" ? "active" : ""}`}
          >
            <Link to="/acessos" onClick={() => setOpen(false)}>
              <ShieldCheck />
              Acessos da equipe
            </Link>
          </Button>
        </nav>
        <div className="mt-auto border-t border-border mx-5 py-5">
          <div className="flex items-center gap-2 text-xs font-medium">
            <Leaf size={15} className="text-primary" />
            Restaurante Rio Verde
          </div>
          <p className="text-[10px] text-muted-foreground mt-1 ml-6">Grupo Decio · RVD</p>
        </div>
      </aside>
      <div className="app-main">
        <header className="app-topbar">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu"
              aria-label="Abrir menu"
              onClick={() => setOpen(!open)}
            >
              <Menu />
            </Button>
            <span className="text-xs text-muted-foreground">Restaurante Rio Verde</span>
            <span className="text-border">/</span>
            <span className="text-xs font-medium">Gestão de equipe</span>
          </div>
          <div className="flex items-center gap-4">
            {user ? (
              <>
                <span className="avatar-small">{user.email?.slice(0, 2).toUpperCase()}</span>
                <div className="hidden sm:block">
                  <p className="text-xs font-semibold">{user.email?.split("@")[0]}</p>
                  <p className="text-[10px] text-muted-foreground">Conta conectada</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  title="Sair"
                  aria-label="Sair"
                  onClick={() => void supabase.auth.signOut()}
                >
                  <LogOut />
                </Button>
              </>
            ) : (
              <Button asChild variant="outline" size="sm">
                <Link to="/auth">
                  Entrar <ChevronDown />
                </Link>
              </Button>
            )}
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
