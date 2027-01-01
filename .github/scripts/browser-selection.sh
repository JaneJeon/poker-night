#!/usr/bin/env bash
set -euo pipefail

# Discover with the same test settings and selectors that the browser jobs use.
export CI=true
unset PLAYWRIGHT_DISCOVER_ALL
export HANDS
HANDS=$(yq -er '.jobs.browser.env.HANDS' .github/workflows/ci.yml)
jobs=$(yq -o=json -I=0 -e '.jobs.browser.strategy.matrix.include[]' .github/workflows/ci.yml)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Keep both the project-specific ID and the source identity (independent of a
# project's tags). Nested suites can generate several tests on the same line.
list() {
  if ! ./node_modules/.bin/playwright test --list --reporter=json "$@" > "$work/report.json"; then
    echo 'Playwright could not list the tests:' >&2
    jq -r '.errors[]?.message' "$work/report.json" >&2
    return 1
  fi
  jq -cer '
    def specs($parents):
      ($parents + [.title]) as $path
      | (.specs[]? | . as $spec | .tests[] | {
          id: $spec.id,
          project: .projectName,
          tags: $spec.tags,
          source: [$spec.file, $spec.line, $spec.column, $path + [$spec.title]]
        }),
        (.suites[]? | specs($path));
    .suites[] | specs([])' "$work/report.json"
}

list > "$work/discovered"
PLAYWRIGHT_DISCOVER_ALL=1 list > "$work/all"

: > "$work/selected"
while IFS= read -r job; do
  name=$(jq -er '.name' <<< "$job")
  selector=$(jq -er '.tests' <<< "$job")
  echo "Discovering cases for $name"
  # Split the selectors the same way as the browser job.
  read -r -a args <<< "$selector"
  list "${args[@]}" > "$work/job"
  cat "$work/job" >> "$work/selected"
  echo "  $(wc -l < "$work/job" | tr -d ' ') cases"
done <<< "$jobs"

export LC_ALL=C
jq -c '.source' "$work/all" | sort -u > "$work/all-sources"
jq -c '.source' "$work/discovered" | sort -u > "$work/tagged-sources"
comm -23 "$work/all-sources" "$work/tagged-sources" > "$work/untagged"

# The phone jobs split these suites by language. An incorrect or missing tag
# would still run once, but put a case in the wrong job.
jq -c '
  select(.project == "phone" and
    (.source[0] == "moments.spec.ts" or .source[0] == "moments-bet-places.spec.ts"))
  | ([.source[3][] | select(test(" (en|ko)$"))] | first // "") as $suite
  | select(($suite | endswith(" ko")) != ((.tags | index("ko")) != null) or
           ($suite | endswith(" en")) != ((.tags | index("en")) != null) or
           $suite == "")' "$work/discovered" > "$work/language-mismatch"

sort -u "$work/discovered" > "$work/expected"
sort "$work/selected" > "$work/actual"
uniq -d "$work/actual" > "$work/duplicates"
comm -23 "$work/expected" "$work/actual" > "$work/missing"
sort -u "$work/actual" > "$work/selected-unique"
comm -13 "$work/expected" "$work/selected-unique" > "$work/unexpected"

if [[ -s "$work/language-mismatch" || -s "$work/untagged" || -s "$work/missing" || -s "$work/duplicates" || -s "$work/unexpected" ]]; then
  if [[ -s "$work/language-mismatch" ]]; then
    echo 'A phone layout case has a language tag that disagrees with its suite:'
    jq -cr '[.source, .tags]' "$work/language-mismatch"
  fi
  if [[ -s "$work/untagged" ]]; then
    echo 'No browser project selects these tests. Give them an applicable project tag:'
    cat "$work/untagged"
  fi
  if [[ -s "$work/missing" ]]; then
    echo 'No CI browser job selects these project-specific tests. Add the file to the appropriate row in .github/workflows/ci.yml:'
    jq -cr '[.project, .source]' "$work/missing"
  fi
  if [[ -s "$work/duplicates" ]]; then
    echo 'More than one CI browser job selects these project-specific tests. Check the matching rows in .github/workflows/ci.yml:'
    jq -cr '[.project, .source]' "$work/duplicates"
  fi
  if [[ -s "$work/unexpected" ]]; then
    echo 'CI selected cases absent from normal Playwright discovery:'
    jq -cr '[.project, .source]' "$work/unexpected"
  fi
  exit 1
fi

echo "CI selects all $(wc -l < "$work/expected" | tr -d ' ') discovered browser cases exactly once."
