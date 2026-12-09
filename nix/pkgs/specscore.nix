{ buildGoModule, fetchFromGitHub }:

buildGoModule rec {
  pname = "specscore";
  version = "0.59.5";

  src = fetchFromGitHub {
    owner = "specscore";
    repo = "specscore-cli";
    rev = "v${version}";
    hash = "sha256-SJriopm5NGaw1xWqtTpna+B8wur+hQprB9IdW/nGsCI=";
  };

  vendorHash = "sha256-aXhpmjjUIdPu4gQVnRFl1HtTEtAXB4AbUY1DAxo2310=";
  subPackages = [ "cmd/specscore" ];
  env.CGO_ENABLED = "0";
  ldflags = [ "-X github.com/strongo/buildinfo.version=${version}" ];
}
