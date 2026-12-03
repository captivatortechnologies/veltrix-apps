# Changelog

## 0.9.4 — 2026-12-02

### `validate` rejects browser dialogs in client code

`window.confirm`, `window.alert`, `window.prompt` and a bare `alert()` in an
app's `client/` are now errors. They block the page, ignore the tenant's theme
and cannot be tested; use `useConfirmDialog` and `useToast` from
`@veltrixsecops/app-sdk/ui`.

`sidebarItems` in `client/index.tsx` now warns: the platform never read it, and
navigation comes from `client.pages` in the manifest.

## 0.9.3 — 2026-11-17

### `login` and `whoami` work against current platforms again

Both commands called `/api/auth/api-key/check`, which the platform removed, so
`veltrix login` failed with a 404 and told you to check `--url`. They now verify
the key with `/api/api-keys/self` and show the tenant and the key's expiry. The
platform no longer reports a key's scopes or role over the API, so those lines
are gone; the key's role is managed in Settings → Keys & Tokens.

## 0.9.2 — 2026-09-17

### `validate` catches the braced form of the drift guard too

The rule added in 0.9.1 matched only `if (x) return { hasDrift: false, diffs: [] }`
on one line. The braced spelling means exactly the same thing and is just as
common — 186 instances across 20 apps survived the sweep that rule was written to
enforce. Both forms are now rejected.

## 0.9.1 — 2026-09-16

### `validate` rejects drift that reports a conclusion it did not reach

`hasDrift: false` is a positive assurance — the platform resolves the
component's outstanding drift record on it. A handler returning that because it
had no credential, could not build a client, or had its read refused is claiming
it looked. `DriftResult.checked` (SDK 3.9.0) is how to say otherwise, and
`validate` now fails the bare form on those guards, naming the guard it found.
358 handlers across 36 apps were in that position.

### `validate` rejects a health score written as a fraction

`HealthCheckResult.score` is a percentage — the platform stores it verbatim on
the deployment and the console renders it as `<score>%`, colour-banded at 80 and
50. The type said only `score: number`, so nothing caught a handler returning
`passed / checks.length`, and a perfectly healthy deployment showed as 1%, in
red. Forty-five apps in this repository shipped that way.

`veltrix validate` now fails a `score` assignment that divides by `checks.length`
without scaling by 100, and names the expression to use. It reads a minified
handler as well as source. All 96 apps validate clean.

## 0.9.0 — 2026-09-16

A minor rather than a patch: `veltrix validate` is stricter, so a migration that
passed locally before may now fail. That is the point — every one of these rules
was already enforced by the platform at install time, and this closes the gap
where the two disagreed.

All 96 apps in this repository still validate clean, so no published app is
affected.

### Migration rules now checked locally

- **Session and transaction state statements are rejected.** `SET`, `RESET`,
  `DO`, `BEGIN`, `COMMIT`, `ROLLBACK`, `START TRANSACTION`, `SAVEPOINT`,
  `LISTEN`, `NOTIFY`, `LOAD` and `DISCARD` as the leading token of a statement.
  Migrations run inside a transaction the platform controls, and an app has no
  legitimate need for any of them. `UPDATE t SET c = v` and
  `ALTER TABLE t ... SET ...` are unaffected, because `SET` does not lead there.
- **`set_config()` is rejected** as the function form of `SET`, along with
  `SECURITY DEFINER` and `CREATE PROCEDURE`.
- **A schema-isolated app's tables must declare a `customer_id` column.** An
  app's schema is per-app, not per-tenant, so without it every tenant that
  enables the app shares one undivided pool of rows.
- **`CREATE TABLE ... AS SELECT` is rejected outright.** It declares no column
  list, so the table cannot carry the tenant column.

### Statement splitting

The naive `split(';')` is replaced with the platform's tokenizer, which drops
comments and preserves string and dollar-quoted bodies verbatim. The old split
was wrong in both directions:

- A semicolon inside a comment split the statement mid-comment, so trailing
  prose was reported as a broken statement.
- Leading comments stayed attached, which defeated the start-anchored check
  above. A migration beginning with a comment and then `SET LOCAL ROLE NONE`
  validated clean here and was refused by the platform — the exact statement the
  rule exists to catch, reported as fine by the tool meant to catch it.

A validator that disagrees with the platform is worse than none, because it is
believed.
