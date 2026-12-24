import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { personSchema, snapshotSchema } from "./data/schema";

const snapshots = defineCollection({
  loader: glob({
    pattern: "**/*.json",
    base: "./src/data/snapshots",
  }),
  schema: snapshotSchema,
});

/** People registry: one file per tracked person, outlet or large account. */
const people = defineCollection({
  loader: glob({
    pattern: "**/*.json",
    base: "./src/data/people",
  }),
  schema: personSchema,
});

export const collections = { snapshots, people };
