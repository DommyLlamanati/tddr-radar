import type { APIRoute, GetStaticPaths } from "astro";
import type { Narrative, Snapshot } from "../../../../data/schema";
import { latestSnapshot } from "../../../../lib/snapshots";
import { narrativeCard } from "../../../../lib/og-cards";
import { pngResponse, renderOgPng } from "../../../../lib/og-image";

/** Preview images for narratives in the latest snapshot: /og/<latest-id>/narratives/<narrative-id>.png */
export const getStaticPaths = (async () => {
  const latest = await latestSnapshot();
  return latest.data.narratives.map((narrative) => ({
    params: { id: latest.data.id, slug: narrative.id },
    props: { snapshot: latest.data, narrative },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { snapshot, narrative } = props as { snapshot: Snapshot; narrative: Narrative };
  return pngResponse(await renderOgPng(narrativeCard(snapshot, narrative)));
};
