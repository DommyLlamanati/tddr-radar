import { useMemo, useState } from "react";
import { ArrowDownWideNarrow } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface PeopleRow {
  id: string;
  displayName: string;
  handle: string;
  typeLabel: string;
  lean: "Right" | "Left" | "Nonpartisan" | "Unclear";
  reach: number | null;
  reachLabel: string;
  total: number;
  originated: number;
  amplified: number;
  debunked: number;
  medianHours: number | null;
  timing: string;
  topTopic: string | null;
}

type SortKey = "reach" | "narratives" | "early";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "reach", label: "Reach" },
  { key: "narratives", label: "Narratives" },
  { key: "early", label: "How early" },
];

export function LeanBadge({ lean }: { lean: PeopleRow["lean"] }) {
  const variant = lean === "Right" ? "right" : lean === "Left" ? "left" : "outline";
  return (
    <Badge variant={variant}>
      {lean === "Right" || lean === "Left" ? (
        <span className={cn("size-1.5 rounded-full", lean === "Right" ? "bg-side-right" : "bg-side-left")} aria-hidden="true" />
      ) : null}
      {lean === "Unclear" ? "Lean unclear" : lean}
    </Badge>
  );
}

function compare(key: SortKey) {
  return (a: PeopleRow, b: PeopleRow) => {
    if (key === "narratives") return b.total - a.total || (b.reach ?? 0) - (a.reach ?? 0);
    if (key === "early") {
      if (a.medianHours === null) return b.medianHours === null ? 0 : 1;
      if (b.medianHours === null) return -1;
      return a.medianHours - b.medianHours || b.total - a.total;
    }
    return (b.reach ?? 0) - (a.reach ?? 0) || b.total - a.total;
  };
}

export default function PeopleTable({ rows }: { rows: PeopleRow[] }) {
  const [sort, setSort] = useState<SortKey>("reach");
  const sorted = useMemo(() => [...rows].sort(compare(sort)), [rows, sort]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort people">
        <span className="inline-flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-widest text-muted-foreground">
          <ArrowDownWideNarrow className="size-3.5" aria-hidden="true" /> Sort by
        </span>
        {SORTS.map((s) => (
          <button
            key={s.key}
            type="button"
            aria-pressed={sort === s.key}
            onClick={() => setSort(s.key)}
            className="rounded-full border px-3 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:font-medium aria-pressed:text-primary-foreground"
          >
            {s.label}
          </button>
        ))}
      </div>
      <ol className="flex flex-col overflow-hidden rounded-xl border bg-card">
        {sorted.map((row, i) => (
          <li key={row.id} className="border-b last:border-b-0">
            <a
              href={`/people/${row.id}`}
              className="group grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-4 transition-colors hover:bg-muted/60 sm:grid-cols-[2.5rem_1fr_7rem_8rem_10rem] sm:px-5"
            >
              <span className="font-display text-2xl font-extrabold leading-none text-muted-foreground tabular-nums">{i + 1}</span>
              <span className="min-w-0">
                <span className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <LeanBadge lean={row.lean} />
                  <Badge variant="outline">{row.typeLabel}</Badge>
                </span>
                <span className="block truncate font-semibold leading-snug group-hover:text-primary">{row.displayName}</span>
                <span className="mt-0.5 block truncate font-mono text-[0.7rem] text-muted-foreground">
                  {row.handle}
                  {row.topTopic ? ` · ${row.topTopic}` : ""}
                </span>
                <span className="mt-1 block font-mono text-[0.7rem] text-muted-foreground sm:hidden">
                  {row.total} narrative{row.total === 1 ? "" : "s"} · {row.timing}
                </span>
              </span>
              <span className="flex flex-col items-end sm:items-start">
                <span className="font-mono text-[0.62rem] uppercase tracking-wider text-muted-foreground">Reach</span>
                <span className="font-display text-2xl font-extrabold leading-none tabular-nums">{row.reachLabel}</span>
              </span>
              <span className="hidden flex-col sm:flex">
                <span className="font-mono text-[0.62rem] uppercase tracking-wider text-muted-foreground">Narratives</span>
                <span className="font-display text-2xl font-extrabold leading-none tabular-nums">{row.total}</span>
                <span className="font-mono text-[0.65rem] text-muted-foreground">
                  {row.originated} orig · {row.amplified} amp{row.debunked ? ` · ${row.debunked} deb` : ""}
                </span>
              </span>
              <span className="hidden flex-col sm:flex">
                <span className="font-mono text-[0.62rem] uppercase tracking-wider text-muted-foreground">Median timing</span>
                <span className={cn("text-sm font-medium", row.medianHours !== null && row.medianHours < 0 ? "text-primary" : "")}>{row.timing}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
