"use client";
import type { ActivityDay } from "@/lib/types";

export type ChartPlayer = { email: string; label: string; color: string };

function segOf(day: ActivityDay, email: string): number {
  return day.transcribers.find((t) => t.user_email === email)?.segments ?? 0;
}

function ddmm(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  return m ? `${m[3]}/${m[2]}` : day;
}

/**
 * Grouped bar chart: segments per WAT-day, one bar per transcriber side by
 * side, so you can see who out-produced whom each day. Pure SVG, scrolls
 * horizontally when there are many days. `days` is expected oldest→newest.
 */
export function CompetitionChart({
  days,
  players,
}: {
  days: ActivityDay[];
  players: ChartPlayer[];
}) {
  if (days.length === 0 || players.length === 0) {
    return <p className="text-sm text-muted">Pas encore de données pour le graphe.</p>;
  }

  const PAD = { l: 30, r: 10, t: 18, b: 28 };
  const GROUP = 64;
  const BAR = players.length === 1 ? 28 : 22;
  const GAP = 6;
  const H = 200;
  const innerH = H - PAD.t - PAD.b;
  const W = PAD.l + days.length * GROUP + PAD.r;

  const max = Math.max(
    1,
    ...days.flatMap((d) => players.map((p) => segOf(d, p.email)))
  );
  const groupBarsW = players.length * BAR + (players.length - 1) * GAP;

  return (
    <div data-testid="competition-chart">
      {/* Legend */}
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {players.map((p) => (
          <span key={p.email} className="inline-flex items-center gap-1.5">
            <i className="inline-block h-3 w-3 rounded-sm" style={{ background: p.color }} />
            <span className="font-mono">{p.label}</span>
          </span>
        ))}
      </div>

      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Segments par jour et par transcripteur"
          className="block"
        >
          {/* baseline */}
          <line x1={PAD.l} y1={PAD.t + innerH} x2={W - PAD.r} y2={PAD.t + innerH}
            stroke="currentColor" strokeOpacity={0.2} />
          {/* max gridline + label */}
          <line x1={PAD.l} y1={PAD.t} x2={W - PAD.r} y2={PAD.t}
            stroke="currentColor" strokeOpacity={0.08} />
          <text x={PAD.l - 6} y={PAD.t + 4} textAnchor="end"
            className="fill-muted" fontSize={10}>{max}</text>
          <text x={PAD.l - 6} y={PAD.t + innerH + 4} textAnchor="end"
            className="fill-muted" fontSize={10}>0</text>

          {days.map((d, i) => {
            const gx = PAD.l + i * GROUP + (GROUP - groupBarsW) / 2;
            return (
              <g key={d.day}>
                {players.map((p, j) => {
                  const val = segOf(d, p.email);
                  const h = (val / max) * innerH;
                  const x = gx + j * (BAR + GAP);
                  const y = PAD.t + innerH - h;
                  return (
                    <g key={p.email}>
                      <rect x={x} y={y} width={BAR} height={h} rx={2} fill={p.color} />
                      {val > 0 && (
                        <text x={x + BAR / 2} y={y - 3} textAnchor="middle"
                          className="fill-muted" fontSize={9}>{val}</text>
                      )}
                    </g>
                  );
                })}
                <text x={PAD.l + i * GROUP + GROUP / 2} y={H - 9} textAnchor="middle"
                  className="fill-muted" fontSize={10}>{ddmm(d.day)}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
