# Setup and deployment

You need Node.js 22, a [Supabase](https://supabase.com) project and a GitHub account. To host your own copy, you also need [Vercel](https://vercel.com).

## 1. Database

Link this repository to your Supabase project, then apply the migrations. Your project reference is in the dashboard URL.

```sh
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push --linked --dry-run
npx supabase db push --linked
```

Check the dry run before the last command. It should list only migrations from `supabase/migrations`.

## 2. GitHub sign-in

1. Create a [GitHub OAuth app](https://supabase.com/docs/guides/auth/social-login/auth-github) with the callback `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`.
2. In Supabase, turn on the GitHub provider and enter the client ID and secret. Never put the secret in this repository.
3. Set the Site URL to your live address, and add `http://localhost:5173` to the [redirect list](https://supabase.com/docs/guides/auth/redirect-urls).

## 3. Run locally

Set these in `.env.local`, then run `npm run dev`:

| Variable                        | Value                |
| ------------------------------- | -------------------- |
| `VITE_SUPABASE_URL`             | Your project URL     |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Your publishable key |

Both are visible in the browser. Never use a service-role key.

## 4. Deploy

Import the repository into Vercel, set the same two variables and deploy `main`. `vercel.json` sets the build and security headers. Redeploy after changing a variable, because values are fixed when the app is built. If your Supabase project uses a custom domain, add it to `connect-src` in `vercel.json`.

## Update the database

Apply new migrations **before** you deploy the code that needs them. Write each one so the version already live keeps working.

```sh
npx supabase migration list --linked
npx supabase db push --linked --dry-run
npx supabase db push --linked
```

If the list shows remote versions that aren't in this repository, stop and find out why. Don't reset the database or edit its history to get past it.

## Before a release

1. Run `npm run check` and `npm run test:e2e`.
2. Run `npm run test:live`. It creates two temporary users in your hosted project, checks saving, isolation and conflicts, then removes them.
3. On the live site, check GitHub sign-in, reload and sign-out.
4. Open a share link signed out, change it to editor for a second account, then turn it off and confirm it stops working.

## Troubleshooting

**Stuck on "Restoring your session…"** Supabase pauses free projects after a period without use. Resume the project from its dashboard, then reload.
