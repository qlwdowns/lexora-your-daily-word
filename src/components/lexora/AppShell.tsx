import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BarChart3, BookMarked, Heart, Home, RotateCcw, Settings, Sparkles } from "lucide-react";
import { LexoraLogo, LexoraMark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { useLexora } from "@/hooks/useLexora";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/mis-palabras", label: "Palabras", icon: BookMarked },
  { to: "/favoritas", label: "Favoritas", icon: Heart },
  { to: "/repasar", label: "Repasar", icon: RotateCcw },
  { to: "/progreso", label: "Progreso", icon: BarChart3 },
  { to: "/ajustes", label: "Ajustes", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { session } = useLexora();

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-sidebar px-4 py-6 lg:flex">
        <div className="px-2">
          <LexoraLogo />
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-card"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                <Icon className={cn("h-[18px] w-[18px]", active && "text-primary")} />
                {label}
              </Link>
            );
          })}
          <Link
            to="/reto"
            className={cn(
              "mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
              pathname === "/reto"
                ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-card"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <Sparkles className="h-[18px] w-[18px] text-accent" />
            Weekend Challenge
          </Link>
        </nav>
        <div className="flex items-center justify-between border-t border-sidebar-border pt-4">
          <ThemeToggle />
          {session ? (
            <span className="max-w-[9rem] truncate text-xs text-muted-foreground">
              {session.user.email}
            </span>
          ) : (
            <Button asChild size="sm" variant="secondary" className="rounded-full">
              <Link to="/auth">Crear cuenta</Link>
            </Button>
          )}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/85 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+2.5rem)] backdrop-blur-xl lg:hidden">
        <Link to="/" className="flex items-center gap-2 text-primary">
          <LexoraMark className="h-8 w-8" />
          <span className="font-display text-base font-bold text-foreground">LEXORA</span>
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          {!session && (
            <Button asChild size="sm" variant="secondary" className="rounded-full text-xs">
              <Link to="/auth">Entrar</Link>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 lg:max-w-4xl lg:pt-10 lg:pb-16 lg:pl-72 lg:pr-8">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="flex items-stretch justify-around">
          {NAV.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-12 items-center justify-center rounded-full transition-all duration-200",
                    active && "bg-secondary",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
