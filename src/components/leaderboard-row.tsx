import { getEloRank } from "@/lib/elo";

export function LeaderboardRow({
  entry,
  highlight,
  label,
}: {
  entry: { rank: number; displayName: string; eloScore: number };
  highlight?: boolean;
  label?: string;
}) {
  const rank = getEloRank(entry.eloScore);

  return (
    <div
      className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 ${
        highlight ? "bg-maths/15 text-maths" : "text-text"
      }`}
    >
      <div className="w-7 text-xs font-bold text-text-faint">#{entry.rank}</div>
      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[11px] font-bold">
        {entry.displayName.slice(0, 2).toUpperCase()}
      </div>
      <div className="flex-1 text-sm font-semibold">{label ?? entry.displayName}</div>
      <div className="text-[10.5px] font-bold" style={{ color: rank.tier.colorVar }}>
        {rank.displayName.toUpperCase()}
      </div>
      <div className="w-10 text-right text-sm font-bold tabular-nums">{entry.eloScore}</div>
    </div>
  );
}
