# Roadmap

## Next

- [ ] **Install as an app.** Add a manifest, icons and a service worker that caches the app shell only, never signed-in data.
- [ ] **Working hours.** Let people change the 08:00 to 18:00 day used for free time.

## Verify

- [ ] Run `npm run test:live` and the [release checks](deployment.md#before-a-release) on the hosted app.
- [ ] Test on physical iOS and Android devices, Safari and Firefox.
- [ ] Review with a screen reader, at high zoom and by touch.

## Improve

- [ ] Clear two lint warnings about state updates in timetable effects.
- [ ] Measure loading on slow devices and split the first JavaScript file if it helps.
- [ ] Make the phone drag test reliable on a busy computer.

## Ideas

| Idea            | What it adds                    |
| --------------- | ------------------------------- |
| Recurring tasks | Repeat tasks and sessions       |
| Time tracking   | Compare planned and actual time |
| Dependencies    | Show blocked tasks              |
| Calendar sync   | Connect to other calendars      |
| Board templates | Reuse a workflow                |
| Offline editing | Queue changes until reconnected |
