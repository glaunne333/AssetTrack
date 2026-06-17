# AssetTrack Portfolio Demo

AssetTrack is a frontend-only portfolio demo for an internal asset custody and inventory workflow. It shows how laptops, monitors, phones, ID cards, and tools move through registration, assignment, return, repair, closure, audit logging, and archive review.

The live Vercel demo runs entirely in the browser with seeded mock data stored in `localStorage`. There is no backend requirement for the deployed demo. The app is still structured around mock API methods and runtime config so a future Supabase-backed API can replace the mock layer without changing the user-facing workflow.

## Demo Roles

- **Admin**: reviews closed records, restores archived assets, and checks audit history.
- **Asset Manager**: registers assets, assigns custody, records returns, opens/closes repairs, marks assets lost or retired, and archives closed records.
- **Employee**: views assigned equipment and acknowledges custody.

The login screen uses role buttons only. Visitors do not need credentials.

## What The Demo Shows

- Role-based action queues so each user has a clear next step.
- Seeded assets across available, assigned, under repair, lost, retired, and archived states.
- Lifecycle actions with business-rule checks.
- Audit log entries for each meaningful action.
- Soft archiving for lost or retired assets instead of deleting history.
- Hover tooltips on workflow controls explaining what would happen when a backend is wired.
- Runtime config in `config.js` for future API switching.

## Future Backend Plan

The intended backend version can use ASP.NET Core MVC or a Web API with Supabase PostgreSQL. The core tables would be:

- `Users`
- `AssetCategories`
- `Assets`
- `AssetAssignments`
- `AssetConditionLogs`
- `AssetAuditLogs`

Backend actions should validate permissions, update lifecycle state, and write audit rows in the same transaction. For example, assigning an asset should verify that the asset is still available, create an assignment row, update the current holder, and append an audit event.

## Vercel Deployment

This project is static and can be deployed from the repository root.

```text
Framework Preset: Other
Build Command: None
Output Directory: .
Install Command: None
```

If Vercel requires a build command, use:

```text
npm run build
```

The build script is intentionally a no-op because the demo is plain HTML, CSS, and JavaScript.

## Local Run

Open `index.html` directly in a browser, or serve the folder with any static server.

```powershell
npx serve .
```

## Intentional Scope

- No real authentication yet.
- No Supabase connection yet.
- No file uploads, barcode scanner, notifications, analytics, or reporting suite.
- No destructive deletes; archive is modeled as a soft state.

The goal is to demonstrate workflow design, frontend implementation, honest deployment tradeoffs, auditability, and backend-ready thinking without blocking the portfolio demo on hosting or database setup.
