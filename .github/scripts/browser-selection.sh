#!/usr/bin/env bash
set -euo pipefail

# Discover with the same test settings and selectors that the browser jobs use.
export CI=true
export HANDS
HANDS=$(yq -er '.jobs.browser.env.HANDS' .github/workflows/ci.yml)
selectors=$(yq -er '.jobs.browser.strategy.matrix.include[].tests' .github/workflows/ci.yml)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Keep both the project-specific ID and the source identity (independent of a
# project's tags). Nested suites can generate several tests on the same line.
list() {
  npx playwright test --list --reporter=json "$@" | jq -cr '
    def specs($parents):
      ($parents + [.title]) as $path
      | (.specs[]? | . as $spec | .tests[] | {
          id: $spec.id,
          project: .projectName,
          source: [$spec.file, $spec.line, $spec.column, $path + [$spec.title]]
        }),
        (.suites[]? | specs($path));
    .suites[] | specs([])'
}

list > "$work/discovered"
PLAYWRIGHT_DISCOVER_ALL=1 list > "$work/all"

: > "$work/selected"
while IFS= read -r selector; do
  # The workflow selectors are space-separated Playwright arguments.
  read -r -a args <<< "$selector"
  list "${args[@]}" >> "$work/selected"
done <<< "$selectors"

export LC_ALL=C
jq -c '.source' "$work/all" | sort -u > "$work/all-sources"
jq -c '.source' "$work/discovered" | sort -u > "$work/tagged-sources"
comm -23 "$work/all-sources" "$work/tagged-sources" > "$work/untagged"

sort -u "$work/discovered" > "$work/expected"
sort "$work/selected" > "$work/actual"
uniq -d "$work/actual" > "$work/duplicates"
comm -23 "$work/expected" "$work/actual" > "$work/missing"

if [[ -s "$work/untagged" || -s "$work/missing" || -s "$work/duplicates" ]]; then
  if [[ -s "$work/untagged" ]]; then
    echo 'No browser project selects these tests. Give them an applicable project tag:'
    cat "$work/untagged"
  fi
  if [[ -s "$work/missing" ]]; then
    echo 'No CI browser job selects these project-specific tests:'
    jq -cr '[.project, .source]' "$work/missing"
  fi
  if [[ -s "$work/duplicates" ]]; then
    echo 'More than one CI browser job selects these project-specific tests:'
    jq -cr '[.project, .source]' "$work/duplicates"
  fi
  exit 1
fi

echo "CI selects all $(wc -l < "$work/expected" | tr -d ' ') discovered browser cases exactly once."
