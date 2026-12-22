# Ergon working rules

React, strict TypeScript and Vite, with Supabase as the backend. Read [scope](docs/project-overview.md) and [architecture](docs/architecture.md) before changing the design. The [roadmap](docs/roadmap.md) says what comes next. Interface work also follows [src/AGENTS.md](src/AGENTS.md).

## Rules

- Keep the interface (`src/features`), pure rules (`src/domain`) and infrastructure (`src/lib`) separate. Keep one app until a second deployable exists.
- Every public table needs row-level security and tests that one user can't reach another's data. Check ownership across related rows too.
- Change the schema with a new migration, then run `npm run db:types`.
- A date is a deadline. A UTC instant is scheduled work. Scheduling never changes a task's status.
- Use accessible native controls first. Every drag needs a keyboard or form alternative.

## Working style

- Decide small, reversible details yourself. Ask when a choice is costly, hard to undo or changes the scope.
- Write the least code that solves the problem and match the existing style.
- Do what was asked. List other worthwhile work at the end and leave it alone.
- Judge suggestions from other agents and bots on their merits.
- Use Conventional Commits, one change each. Never commit secrets or build output.

## Checks

- Run the tests for what you changed once. Then run `npm run check` and `npm run test:e2e` once at the end.
- Check as much as needed for migrations, access rules and hard-to-reproduce bugs.
- For documentation, `npm run format:check` and a read of the diff are enough.
- Say which checks you did not run.
