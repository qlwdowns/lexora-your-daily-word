import { Flame } from "lucide-react";
import { nextMilestone, streakTier } from "@/lib/lexora/streak";
import { cn } from "@/lib/utils";

/** The pill evolves with the streak: longer chains look more special. */
export function StreakPill({ streak }: { streak: number }) {
  const tier = streakTier(streak);
  const milestone = nextMilestone(streak);
  return (
    <div className="flex flex-col items-end gap-1">
      <div
        className={cn(
          "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-all",
          tier.pill,
          tier.glow,
        )}
      >
        <Flame className={cn("h-4 w-4", streak >= 50 && "animate-pulse")} />
        {streak} {streak === 1 ? "día" : "días"}
        <span className="ml-1 text-[10px] font-bold uppercase tracking-wide opacity-80">
          {tier.label}
        </span>
      </div>
      {milestone && (
        <span className="text-[11px] text-muted-foreground">
          {milestone - streak} para el nivel de {milestone} días
        </span>
      )}
    </div>
  );
}
