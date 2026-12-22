# Scope

Build a lightweight, authenticated application that combines **kanban task management with calendar-based planning**. Users organise tasks into private boards, track progress through customisable columns, and schedule those same tasks in a timetable.

The application is hosted on the web, supports desktop and mobile browsers, and is installable as a Progressive Web App (PWA). Data persists centrally and is accessible across devices.

> PWA installation and dragging unscheduled tasks onto the calendar are not built yet. Scheduling currently uses task-selection forms. See the [roadmap](roadmap.md).

## Core Scope

| Area           | Capabilities                                                           |
| -------------- | ---------------------------------------------------------------------- |
| Authentication | GitHub OAuth, persistent sessions, logout                              |
| Boards         | Create, edit, archive, and delete boards                               |
| Columns        | Customizable workflow stages and ordering                              |
| Cards          | Titles, descriptions, priority tiers, labels, due dates, and archiving |
| Organization   | Drag-and-drop movement, search, and filtering                          |
| Timetable      | Daily and weekly calendar views for scheduled tasks                    |
| Portability    | JSON export/import and PWA installation                                |
| Accessibility  | Responsive layouts, keyboard controls, and alternatives to dragging    |

## Timetable and Calendar

The timetable is **another view of the same cards**, rather than a separate collection of events. A card’s workflow status and scheduled time are independent: scheduling a task does not move it into “In Progress.”

The calendar includes an **unscheduled-task panel** where users can select cards from their boards and place them into time slots.

Key interactions:

- Drag a card onto the calendar to create a scheduled work session.
- Move or resize a session to change its start time or duration.
- Open a session to edit the underlying card or its scheduling details.
- Remove a session without deleting the card.
- Schedule multiple sessions for one card when work spans several days.
- Filter the timetable by board, label, or completion status.

**Due dates and scheduled sessions serve different purposes.** A due date represents a deadline; a session reserves time to work on the task. Due dates appear as deadline markers, while sessions occupy time slots.

For example, “Prepare proposal” could be due Friday and have work sessions scheduled for Tuesday morning and Thursday afternoon. Both sessions reference the same card.

The first version should support daily and weekly views, visible overlap warnings, and timezone-aware scheduling. On mobile, provide an agenda view and a scheduling form alongside drag-and-drop interactions. Completing a card marks its sessions as completed while preserving their history.

## Technology Stack

| Layer               | Technology                          | Responsibility                                  |
| ------------------- | ----------------------------------- | ----------------------------------------------- |
| Application         | React, TypeScript, Vite             | Frontend and build tooling                      |
| Interface           | Tailwind CSS, Lucide                | Styling and icons                               |
| Kanban interactions | dnd-kit                             | Card and column movement                        |
| Calendar            | FullCalendar                        | Time-grid rendering and scheduling interactions |
| Server state        | TanStack Query                      | Fetching, caching, optimistic updates           |
| Authentication      | Supabase Auth                       | OAuth and session management                    |
| Database            | Supabase PostgreSQL                 | Persistent application data                     |
| API                 | Supabase PostgREST and database RPC | CRUD and transactional operations               |
| Authorization       | PostgreSQL row-level security       | Ownership and access enforcement                |
| Hosting             | Vercel                              | Deployment and HTTPS delivery                   |
| PWA                 | Web manifest, service worker        | Installation and application-shell caching      |
| Testing             | Vitest, Playwright                  | Logic, integration, and browser verification    |

The calendar uses FullCalendar. See [decision 0002](decisions/0002-calendar-library.md).

## Architecture and Data

The React application communicates with Supabase through its client SDK. PostgreSQL is the source of truth, and row-level security enforces ownership for every entity. A separate NestJS or FastAPI service is unnecessary for the initial scope.

Keep presentation, domain operations, and data access separate. Use database functions for atomic operations such as card reordering, and introduce server functions when integrations or privileged operations require them.

The main entities are:

- `boards`, `columns`, `cards`
- `labels`, `card_labels`
- `scheduled_sessions`, referencing a card with a start and end timestamp
- `user_preferences`, including timezone and calendar settings

Use versioned SQL migrations, foreign keys, and database constraints. Store session timestamps as UTC instants and display them in the selected timezone. Preserve date-only deadlines as dates.

Use optimistic updates with rollback on failed writes. Define conflict handling for edits from multiple devices, and refresh data when the application regains focus.
