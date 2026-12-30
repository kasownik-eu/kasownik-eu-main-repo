#!/usr/bin/env bash
# update-changelog.sh <pr number> <branch>: commits the pull request's CHANGELOG.md entries to its branch.
# TOOLS is a copy of .githooks/ outside the work tree, because the branch checked out here may not have it.
set -euo pipefail
pr=$1
branch=$2

git fetch --quiet origin develop "$branch"
git checkout --quiet --force -B "$branch" "origin/$branch"
merge_base=$(git merge-base origin/develop HEAD)

entries=$(node "$TOOLS/changelog.mjs" --count)
if [ "$entries" = 0 ] && git diff --quiet "$merge_base" HEAD -- CHANGELOG.md; then
  echo "#$pr: nothing to add"
  exit 0
fi

# Another pull request added entries since this branch started: both write to the top of the file, which GitHub
# reports as a conflict. Merge develop, take its CHANGELOG.md and add these entries again.
if ! git diff --quiet "$merge_base" origin/develop -- CHANGELOG.md; then
  if ! git merge --no-ff --no-commit origin/develop; then
    others=$(git diff --name-only --diff-filter=U | grep -vx CHANGELOG.md || true)
    if [ -n "$others" ]; then
      git merge --abort
      echo "::warning::#$pr conflicts with develop outside CHANGELOG.md, resolve it by hand: $(echo "$others" | tr '\n' ' ')"
      exit 0
    fi
    git checkout origin/develop -- CHANGELOG.md
  fi
  git commit --quiet --no-edit
fi

if [ ! -f CHANGELOG.md ]; then
  echo "::warning::#$pr: no CHANGELOG.md on this branch, merge develop into it"
  exit 0
fi

node "$TOOLS/changelog.mjs"
if ! git diff --quiet -- CHANGELOG.md; then
  git commit --quiet -m 'Update CHANGELOG.md' -- CHANGELOG.md
fi

if [ "$(git rev-parse HEAD)" != "$(git rev-parse "origin/$branch")" ]; then
  git push origin "HEAD:refs/heads/$branch"
fi
