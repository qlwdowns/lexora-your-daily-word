import { Flame } from "lucide-react";
import { nextMilestone, streakTier } from "@/lib/lexora/streak";
import { cn } from "@/lib/utils";

/**
 * The pill evolves with the streak: it stays grey until today's word is
 * learned, and only then lights up with the tier colours.
 */
export function StreakPill({
  streak,
  activeToday = true,
  action,
}: {
  streak: number;
  activeToday?: boolean;
  action?: React.ReactNode;
}) {
  const tier = streakTier(streak);
  const milestone = nextMilestone(streak);
  const inactive = !activeToday;
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-all",
            inactive ? "border-border bg-muted text-muted-foreground" : cn(tier.pill, tier.glow),
          )}
        >
          <Flame className={cn("h-4 w-4", !inactive && streak >= 50 && "animate-pulse")} />
          {streak} {streak === 1 ? "día" : "días"}
          <span className="ml-1 text-[10px] font-bold tracking-wide uppercase opacity-80">
            {inactive ? "en pausa" : tier.label}
          </span>
        </div>
        {action}
      </div>
      {milestone && (
        <span className="text-[11px] text-muted-foreground">
          {milestone - streak} para el nivel de {milestone} días
        </span>
      )}
    </div>
  );
}
