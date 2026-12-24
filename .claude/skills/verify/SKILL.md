---
name: verify
description: 'Check a change to Ergon by running its checks and its desktop and phone browser tests, and trying to break it. Use before calling any code or UI change done, but not for docs alone.'
---

1. In a cloud session: `export PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium`. No database is needed; `test:db` runs one in memory.
2. `npm run check`, then `npm run test:e2e -- --trace off --reporter=list`.
3. For interface changes, look at the changed view at phone and desktop sizes in both themes, then use it with the keyboard only.
4. Try to break it: plan several tasks quickly, drop a task while a save is failing, edit the same task in two tabs, cross midnight and a clock change, reach another user's task.
5. Say what you ran and what it showed. `npm run test:live` needs real Supabase keys, so say it was skipped.
