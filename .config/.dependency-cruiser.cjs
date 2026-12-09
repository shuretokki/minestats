module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-orphan-source",
      severity: "error",
      module: {
        path: "^src/",
        pathNot: String.raw`^src/index\.ts$`,
        numberOfDependentsLessThan: 1,
      },
      from: { path: "^(?:src|test)/" },
    },
    {
      name: "no-source-to-test",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "^test/" },
    },
    {
      name: "no-unexported-package-subpaths",
      severity: "error",
      from: {},
      to: { path: "^[A-Za-z0-9@_-][^:]*?/", couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "(?:^|/)node_modules/" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["bun", "browser", "import", "require", "default"],
    },
  },
};
