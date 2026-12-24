import { getCollection } from "astro:content";

let snapshotsCache: ReturnType<typeof loadSnapshots> | undefined;

async function loadSnapshots() {
  const snapshots = await getCollection("snapshots");
  return snapshots.sort(
    (a, b) => Date.parse(b.data.updatedAt) - Date.parse(a.data.updatedAt),
  );
}

/** Newest-first snapshot list. Sorted once per build. */
export async function allSnapshots() {
  snapshotsCache ??= loadSnapshots();
  return snapshotsCache;
}

export async function latestSnapshot() {
  const snapshots = await allSnapshots();
  const latest = snapshots[0];
  if (!latest) {
    throw new Error(
      "No snapshots found. Add a JSON file under src/data/snapshots/ and rebuild.",
    );
  }
  return latest;
}

export async function snapshotById(id: string) {
  const snapshots = await allSnapshots();
  const found = snapshots.find((entry) => entry.data.id === id);
  if (!found) {
    throw new Error(`No snapshot ${id}.`);
  }
  return found;
}

let historyCache: Promise<import("./history").HistoryIndex> | undefined;

/** Every narrative followed across every snapshot. Built once per build. */
export function narrativeHistory() {
  historyCache ??= (async () => {
    const { buildHistory } = await import("./history");
    return buildHistory((await allSnapshots()).map((entry) => entry.data));
  })();
  return historyCache;
}
