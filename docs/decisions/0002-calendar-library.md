# 0002: FullCalendar for the timetable

**Status:** accepted, October 2026

## Decision

Use FullCalendar Standard 7.1.1 with its React time grid and interaction plugins, loaded only when needed.

## Why

A working prototype passed the checks that mattered:

- Daily and weekly grids, dragging, moving and resizing
- Correct times in Dublin when clocks change in spring and autumn
- A usable agenda and forms at phone width
- About 95 KiB of compressed JavaScript
- An MIT licence for everything needed

| Alternative        | Why not                                              |
| ------------------ | ---------------------------------------------------- |
| React Big Calendar | Needs a separate date library and more timezone work |
| Schedule-X         | Dragging and resizing need a paid licence            |

Only FullCalendar was tested in a browser. The others were compared from their documentation.

## Consequences

- Store UTC instants, never local times without an offset.
- Keep deadlines as dates, separate from timed sessions.
- The repeated hour in autumn appears once on the grid, so use the form for exact times.
- Dragging by touch still needs testing on real devices.

The [prototype and full measurements](https://github.com/conoregann/ergon-productivity-tool/tree/1691fc33ff950841ec3b4f021fef0bff74b38c53/docs/spikes/calendar) remain in the project history.
