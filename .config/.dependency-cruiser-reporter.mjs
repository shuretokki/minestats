import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const packageSubpath = /^(?:@[^/]+\/)?[^./:@][^/:]*\//u;
const nodeModulesPath = /(?:^|[\\/])node_modules[\\/]/u;
const installedPackage = /^(?:.*\/)?node_modules\/(?:@[^/]+\/)?[^/]+/u;

function importsPackageInternals(dependency, baseDir) {
  if (nodeModulesPath.test(dependency.module)) {
    return true;
  }
  if (dependency.couldNotResolve || !packageSubpath.test(dependency.module)) {
    return false;
  }

  const [packageDirectory] = dependency.resolved.match(installedPackage) ?? [];
  if (!packageDirectory) {
    return false;
  }

  const manifestPath = resolve(baseDir, packageDirectory, "package.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  return !Object.hasOwn(manifest, "exports") || manifest.exports === null;
}

export default function report({ modules, summary }) {
  const failures = summary.violations.map(
    ({ rule, from, to }) => `${rule.severity} ${rule.name}: ${from} → ${to}`,
  );
  const baseDir = summary.optionsUsed.baseDir ?? process.cwd();
  for (const { source, dependencies } of modules) {
    for (const dependency of dependencies) {
      if (importsPackageInternals(dependency, baseDir)) {
        failures.push(
          `error no-package-internals: ${source} → ${dependency.module}`,
        );
      }
    }
  }
  const environmentIssues = (summary.environment?.issues ?? []).map(
    ({ message }) => message,
  );
  const counts = `${summary.totalCruised} modules, ${summary.totalDependenciesCruised} dependencies cruised`;
  const findings =
    failures.length > 0
      ? failures
      : [`No dependency violations found (${counts}).`];
  return {
    output: [...findings, ...environmentIssues].join("\n") + "\n",
    exitCode: Number(failures.length > 0 || environmentIssues.length > 0),
  };
}
