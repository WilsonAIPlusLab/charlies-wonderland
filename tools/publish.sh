#!/bin/bash
# puts site/ on the gh-pages branch, which GitHub shows as the website. Run it with `npm run publish`, which builds first.
set -e; cd "$(dirname "$0")/.."; export GIT_INDEX_FILE="$(git rev-parse --absolute-git-dir)/site-index"; rm -f "$GIT_INDEX_FILE"
git --work-tree=site add -A -f .; tree=$(git write-tree); old=$(git ls-remote origin refs/heads/gh-pages | cut -f1); [ -n "$old" ] && git fetch -q origin gh-pages
[ -n "$old" ] && [ "$(git rev-parse "$old^{tree}")" = "$tree" ] && { echo "the website is already up to date"; exit 0; }
new=$(git commit-tree "$tree" ${old:+-p "$old"} -m "Website $(date +%Y-%m-%d\ %H:%M)"); git push -q origin "$new:refs/heads/gh-pages"; echo "published $new"
