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
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "relative flex items-center gap-2 overflow-hidden rounded-full border px-4 py-2 text-base font-bold transition-all",
            inactive ? "border-border bg-muted text-muted-foreground" : cn(tier.pill, tier.glow),
          )}
        >
          {!inactive && <span className="streak-shine pointer-events-none absolute inset-0" />}
          <Flame
            className={cn(
              "h-5 w-5 shrink-0",
              inactive && "opacity-60",
              !inactive && streak >= 50 && "streak-flame",
            )}
          />
          <span className="relative z-10">{streak}</span>
          <span className="relative z-10 text-xs font-semibold opacity-90">
            {streak === 1 ? "día" : "días"}
          </span>
          <span className="relative z-10 ml-1 text-[10px] font-extrabold tracking-wide uppercase opacity-85">
            {inactive ? "en pausa" : tier.label}
          </span>
        </div>
        {action}
      </div>
      {milestone && (
        <span className="text-[11px] font-medium text-muted-foreground">
          {milestone - streak} para el nivel de {milestone} días
        </span>
      )}
    </div>
  );
}
