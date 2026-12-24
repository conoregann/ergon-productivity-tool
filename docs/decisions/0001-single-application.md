# 0001: One application with Supabase

**Status:** accepted, October 2026

## Decision

Build one React, TypeScript and Vite application that uses Supabase directly. Keep feature folders, shared rules and data access separate inside it.

## Why

- There is only one thing to deploy, so a workspace of packages would add tooling and no benefit.
- Row-level security puts access rules next to the data, so an API service would mostly repeat them.

## Consequences

- No service-role key may reach the browser.
- Cached data is cleared when the signed-in account changes.
- Rules that need a transaction live in SQL functions.
