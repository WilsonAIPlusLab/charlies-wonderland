#!/bin/bash
# puts site/ into the public repository charlies-wonderland, which GitHub shows as the website; the code stays in its own private one. Run it with `npm run deploy`, which builds first.
set -e; cd "$(dirname "$0")/.."; export GIT_INDEX_FILE="$(git rev-parse --absolute-git-dir)/site-index"; rm -f "$GIT_INDEX_FILE"; to=https://github.com/WilsonAIPlusLab/charlies-wonderland.git
git --work-tree=site add -A -f .; tree=$(git write-tree); old=$(git ls-remote $to refs/heads/main | cut -f1); [ -n "$old" ] && git fetch -q $to main
[ -n "$old" ] && [ "$(git rev-parse "$old^{tree}")" = "$tree" ] && { echo "the website is already up to date"; exit 0; }
new=$(git commit-tree "$tree" ${old:+-p "$old"} -m "Website $(date +%Y-%m-%d\ %H:%M)"); git push -q $to "$new:refs/heads/main"; echo "published $new"
