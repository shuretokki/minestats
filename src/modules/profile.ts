import { createModule } from "../core/module";
import type { GithubSources } from "./github-sources";

export function createProfileModule(source: GithubSources["profile"]) {
  return createModule("profile", source, ({ login, name, avatarUrl, url }) => ({
    login,
    name: name ?? login,
    avatarUrl,
    url,
  }));
}
