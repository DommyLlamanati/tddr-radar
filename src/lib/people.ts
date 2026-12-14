import { getCollection } from "astro:content";
import type { FactCheck, Narrative, Person, Side, SpreaderRole } from "../data/schema";
import { checkPeopleReferences } from "../data/schema";
import { narrativePath } from "./dates";
import { allSnapshots, narrativeHistory } from "./snapshots";
import { topicFor } from "./topics";

/**
 * Narrative-spreader stats. Everything here is computed at build time from the people registry
 * and the `spreaders` tags in the snapshots. Nothing is stored back in the data files.
 */

/** Hit rate needs at least this many of a person's narratives to carry a named fact-check. */
export const HIT_RATE_MIN_RATED = 3;

/**
 * Interim hit-rate rule until the fact-check ledger exists. Only checks by established
 * fact-checking outlets count (the list below). A narrative is "rated false" when any such
 * check, in any snapshot, has a false / fabricated / pants-on-fire rating. Ratings that cite AI
 * replies (Grok, Meta AI), blogs, videos or partisan groups don't count either way.
 */
export const FACT_CHECK_OUTLETS =
  /politifact|factcheck\.org|\bafp\b|reuters|associated press|^ap\b|snopes|lead stories|usa today|washington post|full fact|check your fact|newsguard|science feedback|logically/i;
const FALSE_RATING = /\bfalse\b|pants on fire|fabricat|\bfake\b|hoax/i;
const AI_ONLY = /per (grok|meta ai)|no named fact-check/i;

function namedChecks(checks: FactCheck[]): FactCheck[] {
  return checks.filter((check) => FACT_CHECK_OUTLETS.test(check.outlet) && !AI_ONLY.test(check.rating));
}

const ROLE_RANK: Record<SpreaderRole, number> = { originator: 0, amplifier: 1, debunker: 2 };

export const ROLE_LABEL: Record<SpreaderRole, string> = {
  originator: "Originator",
  amplifier: "Amplifier",
  debunker: "Debunker",
};

export interface PersonNarrative {
  historySlug: string;
  title: string;
  side: Side;
  /** Strongest role across every tagged snapshot (originator > amplifier > debunker). */
  role: SpreaderRole;
  topic: string;
  /** Snapshots where this person was tagged on this narrative, oldest first. */
  snapshotIds: string[];
  firstTaggedId: string;
  lastTaggedId: string;
  /** Story page in the latest snapshot that tags them. */
  storyPath: string;
  /** Earliest fetched post (or, failing that, the first snapshot that tagged them). */
  firstAt: string;
  firstAtIsPost: boolean;
  /** Hours from the narrative's first appearance on the Radar to firstAt. Negative = earlier. */
  hoursAfterFirstSighting: number;
  narrativeFirstSeen: string;
  topPostUrl?: string;
  reach?: number;
  /** null when no named fact-check exists for the narrative. */
  ratedFalse: boolean | null;
}

export interface CoSpreader {
  person: Person;
  shared: number;
}

export interface PersonStats {
  person: Person;
  narratives: PersonNarrative[];
  total: number;
  originated: number;
  amplified: number;
  debunked: number;
  /** Median hours after first sighting over narratives they spread (not debunked). */
  medianHours: number | null;
  topics: { topic: string; count: number }[];
  hitRate: { rated: number; ratedFalse: number; rate: number | null; enough: boolean };
  coSpreaders: CoSpreader[];
  /** Largest follower count recorded on any tag. */
  reach: number | null;
  lastTaggedId: string;
  lastTaggedAt: string;
}

export interface PeopleIndex {
  people: Person[];
  byId: Map<string, Person>;
  stats: PersonStats[];
  statsById: Map<string, PersonStats>;
  taggedSnapshots: string[];
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

let cache: Promise<PeopleIndex> | undefined;

export function peopleIndex(): Promise<PeopleIndex> {
  cache ??= build();
  return cache;
}

async function build(): Promise<PeopleIndex> {
  const people = (await getCollection("people")).map((entry) => entry.data);
  const byId = new Map(people.map((person) => [person.id, person]));
  const snapshots = (await allSnapshots()).map((entry) => entry.data).reverse(); // oldest first
  const errors = checkPeopleReferences(snapshots, new Set(byId.keys()));
  if (errors.length) throw new Error(`Unknown people in spreader tags:\n- ${errors.join("\n- ")}`);
  const history = await narrativeHistory();

  // Every snapshot's version of each history, so fact-checks from any day count.
  const versions = new Map<string, Narrative[]>();
  for (const snap of snapshots) {
    for (const n of snap.narratives) {
      const slug = history.canonical.get(n.id) ?? n.id;
      const list = versions.get(slug) ?? [];
      list.push(n);
      versions.set(slug, list);
    }
  }

  type Acc = { entries: { snapId: string; updatedAt: string; narrative: Narrative; role: SpreaderRole; firstSeen?: string; topPostUrl?: string; reach?: number }[] };
  const acc = new Map<string, Map<string, Acc>>(); // personId -> historySlug -> entries
  const taggedSnapshots = new Set<string>();
  for (const snap of snapshots) {
    for (const n of snap.narratives) {
      if (!n.spreaders?.length) continue;
      taggedSnapshots.add(snap.id);
      const slug = history.canonical.get(n.id) ?? n.id;
      for (const s of n.spreaders) {
        const mine = acc.get(s.personId) ?? new Map<string, Acc>();
        acc.set(s.personId, mine);
        const a = mine.get(slug) ?? { entries: [] };
        a.entries.push({ snapId: snap.id, updatedAt: snap.updatedAt, narrative: n, role: s.role, firstSeen: s.firstSeen, topPostUrl: s.topPostUrl, reach: s.reach });
        mine.set(slug, a);
      }
    }
  }

  const narrativesFor = new Map<string, PersonNarrative[]>();
  for (const [personId, mine] of acc) {
    const list: PersonNarrative[] = [];
    for (const [slug, a] of mine) {
      const thread = history.bySlug.get(slug);
      const first = a.entries[0];
      const last = a.entries[a.entries.length - 1];
      const role = a.entries.map((e) => e.role).sort((x, y) => ROLE_RANK[x] - ROLE_RANK[y])[0];
      const posts = a.entries.map((e) => e.firstSeen).filter((v): v is string => Boolean(v)).sort((x, y) => Date.parse(x) - Date.parse(y));
      const postAt = posts[0];
      const taggedAt = first.updatedAt;
      const firstAtIsPost = Boolean(postAt && Date.parse(postAt) <= Date.parse(taggedAt));
      const firstAt = firstAtIsPost ? postAt! : taggedAt;
      const narrativeFirstSeen = thread?.first.updatedAt ?? taggedAt;
      const withPost = [...a.entries].reverse().find((e) => e.topPostUrl);
      const reach = Math.max(0, ...a.entries.map((e) => e.reach ?? 0)) || undefined;
      const checks = namedChecks((versions.get(slug) ?? [last.narrative]).flatMap((n) => n.factChecks));
      list.push({
        historySlug: slug,
        title: last.narrative.title,
        side: last.narrative.side,
        role,
        topic: topicFor(last.narrative),
        snapshotIds: a.entries.map((e) => e.snapId),
        firstTaggedId: first.snapId,
        lastTaggedId: last.snapId,
        storyPath: narrativePath(last.snapId, last.narrative.id),
        firstAt,
        firstAtIsPost,
        hoursAfterFirstSighting: (Date.parse(firstAt) - Date.parse(narrativeFirstSeen)) / 3_600_000,
        narrativeFirstSeen,
        topPostUrl: withPost?.topPostUrl,
        reach,
        ratedFalse: checks.length ? checks.some((check) => FALSE_RATING.test(check.rating)) : null,
      });
    }
    list.sort((x, y) => Date.parse(y.firstAt) - Date.parse(x.firstAt));
    narrativesFor.set(personId, list);
  }

  const stats: PersonStats[] = [];
  for (const person of people) {
    const list = narrativesFor.get(person.id) ?? [];
    const spread = list.filter((n) => n.role !== "debunker");
    const topicCounts = new Map<string, number>();
    for (const n of list) topicCounts.set(n.topic, (topicCounts.get(n.topic) ?? 0) + 1);
    const rated = spread.filter((n) => n.ratedFalse !== null);
    const ratedFalse = rated.filter((n) => n.ratedFalse).length;
    const co = new Map<string, number>();
    for (const n of spread) {
      const others = new Set<string>();
      for (const [otherId, mine] of acc) {
        if (otherId === person.id) continue;
        const theirs = mine.get(n.historySlug);
        if (theirs && theirs.entries.some((e) => e.role !== "debunker")) others.add(otherId);
      }
      for (const id of others) co.set(id, (co.get(id) ?? 0) + 1);
    }
    const reaches = list.map((n) => n.reach ?? 0).filter(Boolean);
    const lastTagged = list.map((n) => n.lastTaggedId).sort((a, b) => snapshots.findIndex((s) => s.id === b) - snapshots.findIndex((s) => s.id === a))[0] ?? "";
    stats.push({
      person,
      narratives: list,
      total: list.length,
      originated: list.filter((n) => n.role === "originator").length,
      amplified: list.filter((n) => n.role === "amplifier").length,
      debunked: list.filter((n) => n.role === "debunker").length,
      medianHours: median(spread.map((n) => n.hoursAfterFirstSighting)),
      topics: [...topicCounts.entries()].map(([topic, count]) => ({ topic, count })).sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic)),
      hitRate: {
        rated: rated.length,
        ratedFalse,
        rate: rated.length >= HIT_RATE_MIN_RATED ? ratedFalse / rated.length : null,
        enough: rated.length >= HIT_RATE_MIN_RATED,
      },
      coSpreaders: [...co.entries()]
        .map(([id, shared]) => ({ person: byId.get(id)!, shared }))
        .sort((a, b) => b.shared - a.shared || a.person.displayName.localeCompare(b.person.displayName))
        .slice(0, 8),
      reach: reaches.length ? Math.max(...reaches) : null,
      lastTaggedId: lastTagged,
      lastTaggedAt: snapshots.find((s) => s.id === lastTagged)?.updatedAt ?? "",
    });
  }
  stats.sort((a, b) => (b.reach ?? 0) - (a.reach ?? 0));
  return {
    people,
    byId,
    stats,
    statsById: new Map(stats.map((s) => [s.person.id, s])),
    taggedSnapshots: snapshots.map((s) => s.id).filter((id) => taggedSnapshots.has(id)),
  };
}

export function personPath(id: string): string {
  return `/people/${id}`;
}

/** "12h before first sighting", "3d after first sighting", "at first sighting". */
export function timingLabel(hours: number | null): string {
  if (hours === null) return "Not enough data";
  const abs = Math.abs(hours);
  if (abs < 1) return "At first sighting";
  const amount = abs >= 48 ? `${Math.round(abs / 24)}d` : `${Math.round(abs)}h`;
  return `${amount} ${hours < 0 ? "before" : "after"} first sighting`;
}

export const TYPE_LABEL: Record<Person["type"], string> = {
  politician: "Politician",
  pundit: "Pundit",
  outlet: "Outlet",
  influencer: "Influencer",
  anonymous: "Anonymous account",
};

export function compactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: value >= 1_000_000 ? 1 : 0 }).format(value);
}

export const CORRECTIONS_EMAIL = "noreply@tddr.news";

export function correctionsHref(person: Person): string {
  const subject = `Correction request: ${person.displayName} (${person.id})`;
  const body = `Page: https://tddr-radar.vercel.app/people/${person.id}\n\nWhat is wrong, and a public source that shows it:\n`;
  return `mailto:${CORRECTIONS_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
