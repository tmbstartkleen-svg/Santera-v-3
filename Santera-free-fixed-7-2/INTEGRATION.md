# Santera Command Center shell — integration

This starter is dependency-free and keeps your current views, API calls, map, route planner, drawer, and data state intact.

## 1. Copy the files

```bash
mkdir -p frontend/src/components/shell
cp AppShell.jsx frontend/src/components/shell/AppShell.jsx
cp AppShell.css frontend/src/components/shell/AppShell.css
```

## 2. Import AppShell in `frontend/src/App.jsx`

```jsx
import AppShell from './components/shell/AppShell'
```

## 3. Replace only the outer shell in the final `return`

Keep all of your existing state, `loadData`, route functions, and conditional page rendering. Wrap the existing rendered content like this:

```jsx
return (
  <AppShell
    view={view}
    setView={setView}
    title={pageTitle}
    search={search}
    setSearch={setSearch}
    onRefresh={refreshIntelligence}
    refreshing={syncing}
    routeCount={routeFacilities.length}
    facilityCount={facilities.length}
    rightPanel={
      selectedFacility ? (
        <FacilityDrawer
          facility={selectedFacility}
          onClose={() => setSelectedFacility(null)}
          onAddToRoute={addRouteFacility}
        />
      ) : null
    }
  >
    {error && <div className="error-banner">{error}</div>}

    {loading ? (
      <div className="loading-panel">Loading Santera intelligence…</div>
    ) : (
      <>
        {/* Keep your current view conditionals here unchanged. */}
      </>
    )}
  </AppShell>
)
```

## 4. Important

Remove the old outer `<div className="app-shell">`, old `<Sidebar />`, and old `<header className="topbar">` only after the new shell is in place. Do not remove your page components.

## 5. Test

```bash
cd frontend
npm run dev
```

Verify:

- Navigation changes views.
- `Cmd/Ctrl + K` opens the command palette.
- Global page filtering still works.
- Refresh still calls your existing sync function.
- Route count updates.
- Facility drawer opens in the intelligence panel.
- Mobile navigation opens below 780px.
