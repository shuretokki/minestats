set -euo pipefail
shopt -s nullglob

rendered_dir=$1
output_dir=$2
message=$3
ref=$4
remote=$5
workspace=$(git rev-parse --show-toplevel)

if [[ "$(pwd -P)" != "$workspace" || "$ref" != refs/heads/* || "$(git symbolic-ref -q HEAD)" != "$ref" ]]; then
  echo 'Check out the workflow branch at the workspace root before publishing.' >&2
  exit 2
fi

destination=$(realpath -ms -- "$workspace/$output_dir")
if [[ "$output_dir" = /* || "$destination" != "$workspace/"* || "$destination/" = */.git/* ||
  "$(realpath -m -- "$workspace/$output_dir")" != "$destination" ]]; then
  echo 'The output directory must be inside the profile repository and avoid symlinks and .git.' >&2
  exit 2
fi

files=("$rendered_dir/"*.svg)
if (( ${#files[@]} == 0 )); then
  echo 'The renderer produced no SVGs.' >&2
  exit 1
fi

paths=()
for file in "${files[@]}"; do
  target="$destination/${file##*/}"
  if [[ -L "$target" || ( -e "$target" && ! -f "$target" ) ]]; then
    echo 'An SVG destination must be a regular file.' >&2
    exit 2
  fi
  paths+=(":(top,literal)${target#"$workspace/"}")
done

mkdir -p -- "$destination"
cp -- "${files[@]}" "$destination/"
git add -- "${paths[@]}"
changes=$(git diff --cached --name-only -- "${paths[@]}")
if [[ -z "$changes" ]]; then
  exit 0
fi

bot_name='github-actions[bot]'
bot_email='41898282+github-actions[bot]@users.noreply.github.com'
GIT_AUTHOR_NAME=$bot_name GIT_AUTHOR_EMAIL=$bot_email \
  GIT_COMMITTER_NAME=$bot_name GIT_COMMITTER_EMAIL=$bot_email \
  git commit --only -m "$message" -- "${paths[@]}"

export GIT_TERMINAL_PROMPT=0
if [[ -n "${MINESTATS_PUSH_TOKEN:-}" ]]; then
  credential=$(printf 'x-access-token:%s' "$MINESTATS_PUSH_TOKEN" | base64 --wrap=0)
  printf '::add-mask::%s\n' "$credential"
  export GIT_CONFIG_COUNT=1
  export GIT_CONFIG_KEY_0="http.$remote.extraheader"
  export GIT_CONFIG_VALUE_0="Authorization: Basic $credential"
fi
git push --no-follow-tags -- "$remote" "HEAD:$ref"
