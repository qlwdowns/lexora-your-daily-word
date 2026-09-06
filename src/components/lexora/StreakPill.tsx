import { Flame } from "lucide-react";

export function StreakPill({ streak }: { streak: number }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/15 px-3 py-1.5 text-sm font-semibold text-accent-foreground">
      <Flame className="h-4 w-4" />
      {streak} {streak === 1 ? "día" : "días"}
    </div>
  );
}
