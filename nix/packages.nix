pkgs:

  # Add each tool of this project here. Pin the same tool in .config/mise.toml.
[
  pkgs.actionlint
  pkgs.copier
  pkgs.git
  pkgs.gitleaks
  pkgs.just
  pkgs.lychee
  pkgs.pinact
  pkgs.prek
  pkgs.python3
  pkgs.reuse
  pkgs.rumdl
  pkgs.shellcheck
  pkgs.typos
  pkgs.uv
  pkgs.yamllint
  pkgs.zizmor
  (pkgs.callPackage ./pkgs/specscore.nix { })
  pkgs.beads
  pkgs.bun
  pkgs.coreutils
  pkgs.nodejs
  pkgs.semgrep
  pkgs.knope
]
