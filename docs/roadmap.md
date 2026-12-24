# Roadmap

The boards, calendar, sharing and JSON import and export are built. This page lists what is left before the [original scope](project-overview.md) is complete.

## 1. Finish the scope

- [ ] **PWA installation.** Add a manifest, icons and a service worker that caches the application shell only. Never cache signed-in responses.
- [ ] **Drag unscheduled tasks onto the calendar.** The board now sits beside today, so tasks can be dragged across. Keep the form as the keyboard alternative.

Either can be dropped instead, by changing the scope.

## 2. Verify the hosted app

- [ ] Run `npm run test:live` with the Supabase CLI signed in.
- [ ] Check GitHub sign-in, reload and sign-out on the [deployed app](deployment.md).
- [ ] Check that two users can't see each other's data, that turning off a link works, and that edits appear on another device.

## 3. Verify devices and accessibility

- [ ] Physical iOS and Android devices, Safari and Firefox.
- [ ] Screen reader, zoom, contrast and touch.

## 4. Improve quality

- [ ] Clear the lint warnings: two state updates in timetable effects, and one Fast Refresh warning in the calendar spike.
- [ ] Measure loading on slow devices, then decide whether to split the first JavaScript file. It was about 601 kB (173 kB compressed) in October 2026.

## Ideas for later

| Idea            | What it adds                                            |
| --------------- | ------------------------------------------------------- |
| Daily planning  | Choose today's priorities and fit them around free time |
| Capacity        | Compare scheduled work with working hours               |
| Focus mode      | Open one task with a timer                              |
| Recurring tasks | Repeat tasks and sessions                               |
| Time tracking   | Compare planned and actual time                         |
| Dependencies    | Show blocked tasks                                      |
| Calendar sync   | Connect to other calendars                              |
| Suggested slots | Propose times from priority and deadline                |
| Board templates | Reuse a workflow                                        |
| Offline editing | Queue changes until reconnected                         |

Start with daily planning, capacity and focus mode. They connect the board to how time is really spent.

## Last full check

On 29 October 2026, `npm run check` passed with 80 unit and 60 database tests, and `npm run test:e2e` passed 63 browser cases with 5 intentional skips. Those tests use a simulated backend, so they don't replace the hosted checks above.
