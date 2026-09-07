import { Link } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NeedsKeyNotice({
  title = "Configura tu clave de IA",
  description = "Lexora usa tu propia clave de Gemini, Groq u OpenRouter para crear tus palabras. Añádela una vez en Ajustes y listo.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="card-surface animate-rise flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
        <KeyRound className="h-6 w-6" />
      </span>
      <div>
        <h2 className="font-display text-xl font-bold">{title}</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{description}</p>
      </div>
      <Button asChild size="lg" className="rounded-xl">
        <Link to="/ajustes">Ir a Ajustes</Link>
      </Button>
    </div>
  );
}
