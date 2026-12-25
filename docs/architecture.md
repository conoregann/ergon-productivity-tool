# Architecture

Ergon is one React application. It talks directly to Supabase, which provides sign-in, PostgreSQL and access control. Vercel serves the static build, so there is no API service to run.

## Code

| Path                      | Contents                                               |
| ------------------------- | ------------------------------------------------------ |
| `src/app`                 | Shell, menus, themes and global styles                 |
| `src/features/kanban`     | Boards, cards, planning into today                     |
| `src/features/timetable`  | Week view, and today beside a board                    |
| `src/features/focus`      | The session in progress                                |
| `src/features/scheduling` | Session and preference data                            |
| `src/features/…`          | `auth`, `boards` (with sharing) and `portability`      |
| `src/features/demo`       | Entry to the demo                                      |
| `src/domain`              | Rules with no React or database code                   |
| `src/lib`                 | Supabase client, generated types and the demo database |
| `supabase`                | Migrations, which define the schema, and access tests  |
| `tests/e2e`               | Browser tests against a simulated backend              |

## Data invariants

**Ownership.** Every row belongs to one user, and composite foreign keys carry that owner from board to column, card, label and session. Row-level security protects every table. The browser only ever holds a publishable key.

**Sharing.** A board has at most one link, for viewing or editing. Visitors can read it only through `get_shared_board`, and editors must sign in. Board settings, deletion, sharing, sessions and preferences stay with the owner. Turning a link off deletes its token, so old links never work again.

**Revisions.** Each change sends the board or session version it was based on. If that is out of date, the database rejects it with `PT409` (HTTP 409) and the app keeps your draft for review.

**Order.** Cards and columns use whole-number positions. Moves lock the board and renumber in one transaction. Archived cards keep their place.

**Time.** Sessions are UTC instants, shown in the saved timezone. Due dates are plain dates with an optional clock time. Times that are skipped or repeated when clocks change are rejected, never silently shifted.

**Completion.** A card is complete when `completed_at` is set. Its column doesn't matter, and its sessions keep their history.

**Length.** A card takes 15 to 480 minutes, in steps of 15, and one hour by default. Cards and today share a scale of 64px an hour. Free time counts 08:00 to 18:00. These rules live in `src/domain/length.ts`.

## Saving

Board changes appear at once and are undone if the save fails. TanStack Query then fetches the saved state. Session times stay as they were until the server confirms a change, except when you plan a task into today, which appears immediately. Session IDs are created in the browser, and signing out or switching account clears all cached data.

Shared boards refresh every 15 seconds and when the window regains focus.

## Demo

`/?demo` opens a sample workspace without an account. `src/lib/supabase.ts` gives the app a separate client whose requests are answered inside the tab by PostgreSQL compiled to WebAssembly (PGlite), built from the same migrations.

- **No access to real data.** The demo client has no project address or key, and never reads or changes a session saved in the browser. It adds no public access to the hosted database.
- **Same rules.** Requests run as the `authenticated` role with a random user ID, so row-level security, constraints and revision checks all apply.
- **Nothing kept.** The database is in memory and disappears on reload. Colour and theme choices stay in the browser, as they do in the app.
- **No sharing.** Links need the hosted database, so the demo hides them.

The database is about 10 MB and downloads only when someone opens the demo.

## Browser security

`vercel.json` sets a content security policy. Scripts load only from the site itself, and the app can connect only to itself and Supabase. `wasm-unsafe-eval` lets the demo run WebAssembly, but not JavaScript `eval`. `npm run preview` sends the same headers, so the browser tests cover them. HTTPS comes from Vercel and Supabase.

## Database functions

Changes go through SQL functions that run with the caller's own permissions. A few narrow ones run with raised permissions, for sharing checks, board locks and version updates. Each has an empty search path.
