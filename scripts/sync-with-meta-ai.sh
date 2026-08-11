#!/bin/bash
# Santera <-> Meta AI Sync
# Run this before chatting with Meta AI to export latest context

OUT_DIR="./.meta-ai-context"
mkdir -p $OUT_DIR

echo "📦 Exporting Santera context for Meta AI..."

# Copy key files (small, safe to share)
cp -f wrangler.toml $OUT_DIR/ 2>/dev/null
cp -f package.json $OUT_DIR/ 2>/dev/null
cp -f schema.sql $OUT_DIR/ 2>/dev/null
cp -f migrations/0001_init.sql $OUT_DIR/ 2>/dev/null

# Export functions list
ls -R functions/ > $OUT_DIR/file-tree.txt 2>/dev/null
# Concatenate all api files into one context file (under 200kb)
cat functions/api/*.ts > $OUT_DIR/all-api.ts 2>/dev/null
cat functions/_middleware.ts > $OUT_DIR/middleware.ts 2>/dev/null

# Git status
git status --short > $OUT_DIR/git-status.txt 2>/dev/null
git log --oneline -20 > $OUT_DIR/git-log.txt 2>/dev/null

# Zip it
cd $OUT_DIR
zip -r ../santera-context-for-meta-ai.zip . > /dev/null
cd ..

echo "✅ Created santera-context-for-meta-ai.zip"
echo "   Drag this zip into Meta AI chat and I'll be fully up to date"
echo ""
echo "   Or run: cat .meta-ai-context/all-api.ts | pbcopy"
echo "   Then paste into chat"
