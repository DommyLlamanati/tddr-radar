import type { Narrative } from "../data/schema";

/**
 * Topic for a narrative, computed at build time: the title first, then the summary if the title
 * matches nothing. Snapshots have no topic field, so this is a fixed keyword list: the first rule
 * that matches wins.
 * Edit the list here to re-bucket; nothing is stored in the snapshot files.
 */
export const TOPIC_RULES: { topic: string; pattern: RegExp }[] = [
  { topic: "Epstein files", pattern: /epstein/i },
  { topic: "Political violence & conspiracy", pattern: /butler|assassinat|staged|shooting|false flag/i },
  { topic: "Mamdani & New York City", pattern: /mamdani|new york city|\bnyc\b/i },
  { topic: "Immigration", pattern: /somali|immigra|\bice\b|deport|denaturaliz|border|asylum|refugee|migrant/i },
  { topic: "Elections & voting", pattern: /certif|voter|election|ballot|rigged|save america act|filibuster|dominion|midterm|electoral|popular vote/i },
  { topic: "Health care", pattern: /medicare|health|obamacare|trumpcare|\baca\b/i },
  { topic: "Government spending", pattern: /usaid|slush fund|welfare|taxpayer|spending|fraud|payments?\b/i },
  { topic: "Foreign policy & war", pattern: /iran|ukrain|kremlin|russia|steinmeier|ndaa|defense bill|\bwar\b|israel|gaza|vietnam|hanoi|nato|ceasefire/i },
  { topic: "Party leadership", pattern: /schumer|jeffries|van hollen|thune|leader|dscc|fetterman|senate seat|speaker|caucus/i },
  { topic: "Religion & culture", pattern: /jesus|church|hijab|sharia|christian|sermon|university|influencer/i },
  { topic: "Trump & the administration", pattern: /trump|hegseth|white house|cabinet/i },
];

export const OTHER_TOPIC = "Other";

export function topicFor(narrative: Pick<Narrative, "title" | "summary">): string {
  const byTitle = TOPIC_RULES.find((rule) => rule.pattern.test(narrative.title));
  if (byTitle) return byTitle.topic;
  return TOPIC_RULES.find((rule) => rule.pattern.test(narrative.summary.slice(0, 400)))?.topic ?? OTHER_TOPIC;
}
