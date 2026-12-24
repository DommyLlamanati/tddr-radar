import type { APIRoute, GetStaticPaths } from "astro";
import type { Snapshot } from "../../data/schema";
import { latestSnapshot } from "../../lib/snapshots";
import { snapshotCard } from "../../lib/og-cards";
import { pngResponse, renderOgPng } from "../../lib/og-image";

/** Preview image for the latest snapshot only: /og/<latest-id>.png. Archived editions reuse history or default cards. */
export const getStaticPaths = (async () => {
  const latest = await latestSnapshot();
  return [{ params: { id: latest.data.id }, props: { snapshot: latest.data } }];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { snapshot } = props as { snapshot: Snapshot };
  return pngResponse(await renderOgPng(snapshotCard(snapshot)));
};
