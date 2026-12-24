# JSON format

**Export / import** in the account menu saves your workspace as `ergon-export.json`, or adds one to your account.

## Import

- Importing always adds copies. It never replaces or merges boards, so importing twice gives you two copies.
- You see a count of what will be added before anything is saved.
- Rows get new IDs and belong to the signed-in account. Links between them are kept.
- It is all or nothing. One invalid row rejects the whole file.

## File

```json
{
  "format": "ergon",
  "version": 1,
  "boards": [],
  "columns": [],
  "cards": [],
  "labels": [],
  "card_labels": [],
  "scheduled_sessions": []
}
```

Every list is required but can be empty. Rows use the database column names, without `owner_id`, `created_at`, `updated_at` and `version`. Archived boards and tasks are included. Your account details and preferences are not.

Files made before tasks had a length leave out `duration_minutes`. Those tasks import as one hour.

The checks are in [`src/domain/portability.ts`](../src/domain/portability.ts), and the database repeats them.
