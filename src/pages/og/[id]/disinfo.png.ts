import type { APIRoute, GetStaticPaths } from "astro";
import type { Snapshot } from "../../../data/schema";
import { latestSnapshot } from "../../../lib/snapshots";
import { disinfoCard } from "../../../lib/og-cards";
import { pngResponse, renderOgPng } from "../../../lib/og-image";

/** Preview image for the latest disinformation page: /og/<latest-id>/disinfo.png */
export const getStaticPaths = (async () => {
  const latest = await latestSnapshot();
  return [{ params: { id: latest.data.id }, props: { snapshot: latest.data } }];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { snapshot } = props as { snapshot: Snapshot };
  return pngResponse(await renderOgPng(disinfoCard(snapshot)));
};
