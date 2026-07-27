# Santera Build 16.3

## What changed
- Executive dashboard with urgent-signal, recent-recall, map-readiness, and contact-readiness KPIs.
- Priority distribution, territory concentration, and database-quality panels.
- Frontend recall deduplication using facility, product, and date identity.
- Frontend construction deduplication using normalized title and project date.
- Recall filters for source, priority, grouping mode, and sort order.
- Construction filters for stage and sort order.
- Facility filters for priority, map readiness, and contact readiness.
- Improved API validation, actionable error messaging, retry control, loading state, and last-updated timestamp.
- Improved responsive behavior and keyboard navigation.

## Local run
Terminal 1:
```bash
cd ~/Desktop/Python/santera-free-fixed-7
npx wrangler pages dev . --port 8790
```

Terminal 2:
```bash
cd ~/Desktop/Python/santera-free-fixed-7/frontend
npm install
npm run dev
```

Open http://127.0.0.1:5173

## Production build
```bash
cd frontend
npm run build
```
