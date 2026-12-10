import type { composeCard } from "../../../src/cards/samples";
import {
  previewDates,
  previewSources,
} from "../../../src/cli/preview-fixtures";
import { createLanguagesModule } from "../../../src/modules/languages";
import { createProfileModule } from "../../../src/modules/profile";
import { createRepoStatsModule } from "../../../src/modules/repo-stats";

interface Sample {
  date: string;
  card: Parameters<typeof composeCard>[0];
}

export async function sampleCards(): Promise<Array<Sample>> {
  const { profile, repositories } = previewSources;
  const [identity, languages, stats] = await Promise.all([
    createProfileModule(profile).render(),
    createLanguagesModule(repositories).render(),
    createRepoStatsModule(repositories).render(),
  ]);
  if (
    identity.kind !== "content" ||
    languages.kind !== "content" ||
    stats.kind !== "content"
  ) {
    throw new Error("Expected content from all three offline fixtures");
  }

  return [
    {
      date: previewDates.profile,
      card: { kind: "profile", content: identity.content },
    },
    {
      date: previewDates.languages,
      card: { kind: "languages", content: languages.content },
    },
    {
      date: previewDates["repo-stats"],
      card: { kind: "repo-stats", content: stats.content },
    },
  ];
}
