#!/usr/bin/env bash
# Both versions use HEAD's stories, toolchain and viewport settings, even if the old version had no Storybook.
set -euo pipefail
before=$(git rev-parse --verify "${1:?Give the base commit}^{commit}")
after=$(git rev-parse HEAD)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
output="$PWD/shots/compare"
mkdir -p "$output"
dir="$scratch/render"
mkdir "$dir"
git archive "$after" package.json package-lock.json .npmrc | tar -x -C "$dir"
(cd "$dir" && npm ci --prefer-offline --ignore-scripts)

render() {
  local side=$1 revision=$2
  rm -rf "$dir/src" "$dir/art"
  git archive "$revision" src art | tar -x -C "$dir"
  # A removed story must not run on just one side.
  find "$dir/src/app" -name '*.stories.tsx' -delete
  git archive "$after" .storybook 'src/app/*.stories.tsx' package.json tsconfig.json vitest.gallery.config.ts | tar -x -C "$dir"
  (cd "$dir" && npm run test:gallery -- --maxWorkers 2)
  mv "$dir/shots/gallery" "$scratch/$side-pictures"
}

render before "$before"
render after "$after"
cd "$scratch"
# Each state must have a picture for both devices on each revision.
for side in before after; do
  (cd "$side-pictures" && printf '%s\n' *.png | sort) > "$side.list"
  grep '^402-' "$side.list" | cut -d- -f2- > phone
  grep '^1470-' "$side.list" | cut -d- -f2- > laptop
  diff -u phone laptop
done
diff -u before.list after.list

{
  echo '<!doctype html><html lang="en"><meta charset="utf-8"><title>Controls before and after</title>'
  echo '<style>body{font:16px system-ui;margin:24px}section{display:flex;gap:12px}figure{margin:0;min-width:0}img{display:block;margin:6px 0;max-width:100%}</style>'
  echo "<h1>Controls before and after</h1><p>Before <code>$before</code><br>After <code>$after</code></p>"
  echo '<p>Open a picture at full size to inspect it. PNG files can differ by a few pixels along a curved edge even when the code is unchanged.</p>'
  while read -r file; do
    [[ "$file" =~ ^[0-9]+-[a-z0-9-]+\.png$ ]] || exit 1
    if cmp -s "before-pictures/$file" "after-pictures/$file"; then status='Same PNG'; else status='Different PNGs'; fi
    echo "<h2>$status · ${file%.png}</h2><section>"
    for side in before after; do
      echo "<figure><a href='$side-pictures/$file'><img src='$side-pictures/$file' alt='$side'></a><figcaption>$side</figcaption></figure>"
    done
    echo '</section>'
  done < after.list
  echo '</html>'
} > index.html
cp -R index.html before-pictures after-pictures "$output/"
