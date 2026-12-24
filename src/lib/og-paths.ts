import type { Snapshot } from "../data/schema";
import {
  DEFAULT_OG_IMAGE,
  ogDisinfoImagePath,
  ogHistoryImagePath,
  ogImagePath,
  ogNarrativeImagePath,
  rankedNarratives,
} from "./share";
import { latestSnapshot, narrativeHistory } from "./snapshots";

async function historyOgOrDefault(narrativeId: string | undefined): Promise<string> {
  if (!narrativeId) return DEFAULT_OG_IMAGE;
  const index = await narrativeHistory();
  const slug = index.canonical.get(narrativeId);
  return slug && index.bySlug.has(slug) ? ogHistoryImagePath(slug) : DEFAULT_OG_IMAGE;
}

/** Latest edition keeps its snapshot card; archived editions share the top narrative's history card. */
export async function snapshotOgImage(snapshot: Snapshot): Promise<string> {
  const latestId = (await latestSnapshot()).data.id;
  if (snapshot.id === latestId) return ogImagePath(snapshot.id);
  return historyOgOrDefault(rankedNarratives(snapshot)[0]?.id);
}

/** Latest disinformation page keeps its edition card; archived editions use the default card. */
export async function disinfoOgImage(snapshotId: string): Promise<string> {
  const latestId = (await latestSnapshot()).data.id;
  return snapshotId === latestId ? ogDisinfoImagePath(snapshotId) : DEFAULT_OG_IMAGE;
}

/** Latest story pages keep their edition card; archived stories share the narrative history card. */
export async function storyOgImage(snapshotId: string, narrativeId: string): Promise<string> {
  const latestId = (await latestSnapshot()).data.id;
  if (snapshotId === latestId) return ogNarrativeImagePath(snapshotId, narrativeId);
  return historyOgOrDefault(narrativeId);
}
