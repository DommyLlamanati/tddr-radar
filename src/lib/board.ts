import type { Narrative, SeriesPoint } from "../data/schema";

/** Fields the NarrativeBoard island actually renders or sorts on. */
export type NarrativeBoardItem = {
  id: string;
  title: string;
  side: Narrative["side"];
  momentum: number;
  accel: number;
  posts24h: number;
  daily: SeriesPoint[];
  trendingUS: boolean;
};

export function toNarrativeBoardItems(narratives: Narrative[]): NarrativeBoardItem[] {
  return narratives.map((narrative) => ({
    id: narrative.id,
    title: narrative.title,
    side: narrative.side,
    momentum: narrative.momentum,
    accel: narrative.accel,
    posts24h: narrative.posts24h,
    daily: narrative.daily,
    trendingUS: narrative.trendingUS,
  }));
}
