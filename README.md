# ems-frontend

React + Vite frontend for the Cirrus EMS backend (`../ems-backend`). Scoped
deliberately to the modules that actually have write endpoints today — see
`../frontend_plan.md` for the full plan and `../BACKEND_GAPS.md` for what's
blocking the rest.

## Stack

React 19, Vite, TypeScript, Tailwind CSS, Radix/shadcn primitives (copied
from `../app/src/components/ui` — same design system as the rest of the
platform), TanStack Query, React Hook Form + Zod, react-router-dom v7.

## Running it

```
npm install
npm run dev       # http://localhost:5174
```

Requires `ems-backend` running against `cirrus_db` (see `../ems-backend/README.md`)
— `VITE_API_BASE_URL` in `.env` points at it (defaults to
`http://localhost:3000/api/v1/ems`).

```
npm run build      # tsc -b && vite build
npm run lint
```

## What's actually functional

Only three modules have real write endpoints in `ems-backend` right now:

- **Inventory Items** (`/inventory/items`) — full CRUD.
- **Stock Movements** (`/inventory/stock-movements`) — append-only ledger, list + create.
- **Job Parts** (`/job-parts`) — a real state machine (`planned → requested → issued → used → returned`, with cancel), exposed as explicit action buttons rather than a raw status field.

Every other item in the sidebar (marked with a dim dot) renders a
`<ComingSoon>` page naming the exact backend gap — never a form with
nowhere to send its data. See `nav-config.ts` for the full list and reasons.

## Auth

There is no authentication layer in `ems-backend` yet. `CurrentUserProvider`
(`src/contexts/current-user.tsx`) is a deliberate, isolated stand-in: it
tracks a `core.users` id in `localStorage` and every mutation hook attaches
it as `createdBy`. Replace this provider, not every module, when real auth
lands.
# ems_frontend
