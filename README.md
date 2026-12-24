# Ergon

**Organise tasks. Plan your time.**

A private kanban workspace with a calendar. Deadlines, scheduled work and completion stay separate, so planning a task never changes its status.

**[Open the app](https://ergon-productivity-tool.vercel.app)** (sign in with GitHub)

![A board with columns, prioritised tasks and a sidebar](docs/images/board.png)

## Features

- **Boards:** custom columns, drag and drop, priorities, labels, search and archives
- **Task lengths:** tasks are sized by how long they take, and dragging one into today plans it into free time
- **Focus:** the current task on its own, with the time left and buttons to finish or extend it
- **Calendar:** daily and weekly views, a mobile agenda, several sessions per task and overlap warnings
- **Sharing:** links for viewing or editing that you can turn off
- **Your data:** JSON export and import
- **Accessible controls:** a keyboard or form alternative to every drag
- **Appearance:** light and dark themes, with a primary and an optional secondary colour

App installation is not built yet. See the [roadmap](docs/roadmap.md).

## Run locally

Requires Node.js 22 and a Supabase project.

```sh
npm ci
cp .env.example .env.local
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. These values are public, so never put a service-role key there. Then apply the [migrations](docs/migrations.md), set up [GitHub sign-in](docs/deployment.md) and start the app:

```sh
npm run dev
```

## Check

| Command             | Runs                                                                               |
| ------------------- | ---------------------------------------------------------------------------------- |
| `npm run check`     | Formatting, lint, types, unit and database tests, and a build                      |
| `npm run test:e2e`  | Desktop and mobile browser tests. Run `npx playwright install chromium` once first |
| `npm run test:live` | Tests against the hosted Supabase project                                          |

## Structure

Built with React, TypeScript, Vite, Supabase, TanStack Query, dnd-kit and FullCalendar.

| Path           | Contents                             |
| -------------- | ------------------------------------ |
| `src/features` | Interface, by feature                |
| `src/domain`   | Rules with no React or database code |
| `src/lib`      | Supabase client and generated types  |
| `supabase`     | Migrations and access tests          |
| `tests/e2e`    | Browser tests                        |

## Documentation

[Scope](docs/project-overview.md) · [Roadmap](docs/roadmap.md) · [Architecture](docs/architecture.md) · [Deployment](docs/deployment.md) · [Migrations](docs/migrations.md) · [JSON format](docs/json-portability.md) · [Working rules](AGENTS.md)

[Security](SECURITY.md) · [MIT licence](LICENSE)
