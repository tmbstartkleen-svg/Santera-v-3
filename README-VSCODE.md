
# Santera v3.1 Elite - VS Code Ready

## 1. Push to GitHub from your MacBook

```bash
# Unzip this in Downloads
cd ~/Downloads
unzip santera-vscode-ready.zip -d santera-v3-elite
cd santera-v3-elite

# Init git
git init
git remote add origin https://github.com/tmbstartkleen-svg/Santera-v-3.git
# or create new repo: Santera-v-3-elite

git add .
git commit -m "v3.1 Elite - Black & Gold + Access + Full Data"
git branch -M main
git push -u origin main --force
```

Open in VS Code:
```bash
code .
```

## 2. Keep Me (Meta AI) Up To Date - 2 options

### Option A - One-click zip (recommended)
In VS Code terminal:
```bash
npm run sync:export
# or
bash ./scripts/sync-with-meta-ai.sh
```
This creates `santera-context-for-meta-ai.zip` (tiny, <100kb)
→ Drag that zip into our chat. I'll read all your latest code instantly.

### Option B - Live GitHub link
If you make repo public for 5 mins:
1. Push
2. Paste github URL here
3. I fetch latest via browser
4. Make private again

### Option C - Auto-sync via GitHub Gist (advanced)
Create a secret gist with your schema + api, I can read it each time.

## 3. Deploy

```bash
npm i
wrangler d1 create santera-db
# copy ID to wrangler.toml
npm run db:push
wrangler secret put CLOUDFLARE_ACCESS_AUD
wrangler secret put CF_ACCESS_TEAM_DOMAIN
wrangler secret put ENCRYPTION_KEY
npm run build && npm run deploy
```

## 4. Daily Workflow

1. Code in VS Code on MacBook
2. `git push`
3. Before asking me for improvements: `npm run sync:export` → drag zip
4. I improve, give you new zip → you unzip + `git push`

This way I'm always working on your LATEST code, not an old copy.

## What's Inside

- functions/_middleware.ts - Cloudflare Access JWT verification (jose)
- functions/api/* - sync, recalls, projects, facilities, optimize-route, construction
- migrations/0001_init.sql - consolidated schema with all Build 14-16 tables
- public/ + src/ - Black & Gold Elite UI (import from artifact)
- .vscode/ - recommended extensions
- scripts/sync-with-meta-ai.sh - keeps me up to date
