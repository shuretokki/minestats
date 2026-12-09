import { createModule } from "../core/module";
import type { GithubSources } from "./github-sources";

const minimumWholePercentForDisplay = 1n;
const percentPerWhole = 100n;

interface LanguageSize {
  name: string;
  color: string | null;
  bytes: bigint;
}

function roundPercentages(
  languages: Iterable<LanguageSize>,
  totalBytes: bigint,
) {
  const shares = Array.from(languages, ({ name, color, bytes }) => {
    const scaledBytes = bytes * percentPerWhole;
    return {
      name,
      color,
      percent: Number(scaledBytes / totalBytes),
      remainder: scaledBytes % totalBytes,
    };
  });
  const assigned = shares.reduce((sum, { percent }) => sum + percent, 0);
  const remaining = Number(percentPerWhole) - assigned;
  const ranked = [...shares].sort(
    (a, b) =>
      Number(b.remainder - a.remainder) || a.name.localeCompare(b.name, "en"),
  );
  for (const share of ranked.slice(0, remaining)) {
    share.percent += 1;
  }
  return shares.map(({ name, color, percent }) => ({ name, color, percent }));
}

function groupSmallShares(
  languages: Iterable<LanguageSize>,
  totalBytes: bigint,
) {
  const minimumScaledBytes = totalBytes * minimumWholePercentForDisplay;
  const visible = [...languages].filter(
    ({ bytes }) => bytes * percentPerWhole >= minimumScaledBytes,
  );
  const visibleBytes = visible.reduce((sum, { bytes }) => sum + bytes, 0n);
  const otherBytes = totalBytes - visibleBytes;

  visible.sort(
    (a, b) => Number(b.bytes - a.bytes) || a.name.localeCompare(b.name, "en"),
  );
  if (otherBytes > 0n) {
    visible.push({ name: "other", color: null, bytes: otherBytes });
  }
  return visible;
}

export function createLanguagesModule(source: GithubSources["repositories"]) {
  return createModule("languages", source, ({ nodes }) => {
    const languages = new Map<string, LanguageSize>();
    let totalBytes = 0n;
    const edges = (nodes ?? []).flatMap((repo) => repo?.languages?.edges ?? []);

    for (const edge of edges) {
      if (edge === null) {
        continue;
      }
      const { name, color } = edge.node;
      const bytes = BigInt(edge.size);
      const previous = languages.get(name);
      languages.set(name, {
        name,
        color: previous?.color ?? color,
        bytes: (previous?.bytes ?? 0n) + bytes,
      });
      totalBytes += bytes;
    }

    if (totalBytes === 0n) {
      return [];
    }
    const visible = groupSmallShares(languages.values(), totalBytes);
    return roundPercentages(visible, totalBytes);
  });
}
