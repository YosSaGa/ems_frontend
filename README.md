<div align="center">
  <img src="src/assets/cirrus-group-logo.png" alt="Cirrus Group" width="180" />

  <h1>Cirrus EMS</h1>
  <p><strong>One workspace for the people behind marine operations.</strong></p>
  <p>Projects, work orders, people and reports — connected to the Cirrus EMS backend.</p>
  <p>
  <img src="https://img.shields.io/badge/React-19-102D40?style=flat-square&logo=react&logoColor=2DD4BF" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-102D40?style=flat-square&logo=typescript&logoColor=2DD4BF" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/Vite-7-102D40?style=flat-square&logo=vite&logoColor=2DD4BF" alt="Vite 7" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-102D40?style=flat-square&logo=tailwindcss&logoColor=2DD4BF" alt="Tailwind CSS 4" />
  </p>
  <p><a href="#the-workspace">The workspace</a> · <a href="#getting-started">Getting started</a> · <a href="#project-guide">Project guide</a></p>
  <img src="src/assets/lobby/workboat.webp" alt="Illustration of a marine workboat" width="100%" />
</div>

## The workspace

Cirrus EMS brings the tools used across marine operations together in one frontend. Sign in to reach the lobby, then open the application you need. Available modules and actions depend on your account and permissions.

| Area | What you'll find |
| --- | --- |
| **Operations** | Projects, scheduled jobs, work orders, reports and job parts |
| **People & HR** | Accounts, attendance, leave, schedules and payroll |
| **Administration** | Users, roles, departments and exchange rates |
| **Connected applications** | Quotations, HR, Stock System and Ship Repair from the lobby |

Some modules are marked as coming soon, and connected applications may have their own sign-in and permissions.

## Getting started

Install dependencies and start the frontend:

```bash
npm install
npm run dev
```

The Vite development server listens on port **5174** by default. Open the address printed in the terminal, then sign in with a Cirrus EMS account.

### API configuration

Set `VITE_API_BASE_URL` in `.env` to the EMS backend API address for your environment. This repository includes the current configuration for this workspace. Restart the development server after changing it.

```dotenv
VITE_API_BASE_URL=https://your-ems-backend.example/api/v1/ems
```

If the variable is absent, the frontend uses the current page's hostname on port 3000 with the path `/api/v1/ems`. Vite exposes `VITE_` variables to browser code, so keep credentials and other secrets out of them.

### Checks

```bash
npm run build
npm run lint
```

## Project guide

| Path | Purpose |
| --- | --- |
| `src/pages/` | Login, lobby, dashboard and application pages |
| `src/components/` | Shared layouts, interface components and controls |
| `src/api/` | EMS API requests and client |
| `src/contexts/current-user.tsx` | Authentication and current-user state |
| `src/App.tsx` | Application routes |
| [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) | Project scope, theme and architecture notes |
| [STATUS.md](STATUS.md) | Dated changes and verification |
| [AGENTS.md](AGENTS.md) | UI theme guidance and change-log instructions |

<div align="center">
  <br />
  <strong>Cirrus Marine Group</strong>
  <br />
  <sub>Built for the people who keep operations moving.</sub>
</div>
