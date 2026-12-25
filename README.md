# Ergon

[![CI](https://github.com/conoregann/ergon-productivity-tool/actions/workflows/ci.yml/badge.svg)](https://github.com/conoregann/ergon-productivity-tool/actions/workflows/ci.yml)
[![MIT licence](https://img.shields.io/badge/licence-MIT-0a0a0a)](LICENSE)

**Work has size.** Ergon draws each task as tall as the time it takes, then lets you drag it into your day to see if it fits.

[Try the demo](https://ergon-productivity-tool.vercel.app/?demo) · [Open the app](https://ergon-productivity-tool.vercel.app) · [Documentation](docs/README.md) · [Roadmap](docs/roadmap.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/plan-dark.png">
  <img src="docs/images/plan-light.png" alt="A kanban board beside today's hours. Taller tasks take longer, and planned tasks are filled in.">
</picture>

## Features

- **Plan:** your board beside today, with the free time you have left
- **Week:** sessions and deadlines from every board
- **Focus:** the current task on its own, with the time remaining
- **Share:** links for viewing or editing that you can turn off
- **Own your data:** JSON export and import

Planning a task never changes its column or its deadline. Everything you can drag also works by keyboard or form.

<table>
  <tr>
    <td><img src="docs/images/week.png" alt="A week of planned sessions with the free time left each day"></td>
    <td><img src="docs/images/focus.png" alt="Focus view with 1 hour 10 minutes left on a task"></td>
  </tr>
</table>

The demo needs no account. It runs the real database schema and access rules in your browser, and sends nothing to a server.

## Quick start

You need Node.js 22 and a [Supabase](https://supabase.com) project.

```sh
git clone https://github.com/conoregann/ergon-productivity-tool.git
cd ergon-productivity-tool
npm ci
cp .env.example .env.local
```

Add your Supabase URL and publishable key to `.env.local`, follow the [setup guide](docs/deployment.md) for the database and GitHub sign-in, then run:

```sh
npm run dev
```

## Development

| Command             | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run check`     | Format, lint, types, unit and database tests, build |
| `npm run test:e2e`  | Desktop and mobile browser tests                    |
| `npm run test:live` | Tests against your hosted Supabase project          |

Built with React, TypeScript, Vite, Supabase, TanStack Query, dnd-kit and FullCalendar. See the [architecture](docs/architecture.md) for how they fit together.

## Licence

[MIT](LICENSE). The Host Grotesk font is under the [SIL Open Font License](public/licenses/host-grotesk-OFL.txt). To report a vulnerability, see the [security policy](SECURITY.md).
