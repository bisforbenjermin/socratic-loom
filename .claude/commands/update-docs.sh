#!/bin/bash
# update-docs.sh — Update project metadata docs
# Usage: update-docs [optional-message]

PROJECT_ROOT=$(pwd)
CUSTOM_MSG="${1:-}"
DATE=$(date +%y%m%d)

# Validate we're in a project
if [ ! -f "CLAUDE.md" ]; then
  echo "❌ Not in a Socratic Loom project (no CLAUDE.md found)"
  exit 1
fi

# Check for changes
if ! git diff --quiet CLAUDE.md HANDOFF.md CHANGELOG.md DECISIONS.md 2>/dev/null; then
  echo "📝 Staging docs..."
  git add CLAUDE.md HANDOFF.md CHANGELOG.md DECISIONS.md
  
  if [ -n "$CUSTOM_MSG" ]; then
    git commit -m "docs: $CUSTOM_MSG [$DATE]"
  else
    git commit -m "docs: update project metadata [$DATE]"
  fi
  
  git push
  echo "✅ Docs updated and pushed [$DATE]"
else
  echo "⚠️  No changes in project docs"
fi
