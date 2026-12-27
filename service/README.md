# Results Service

The service keeps players' accounts, so that they can take their progress to other devices. It is a Cloudflare Worker with a D1 database, on the free plan (D-098). What an account holds and why is in D-095 to D-097 and in `DESIGN.md` §5.3.

| Path             | Purpose                                                     |
| :--------------- | :---------------------------------------------------------- |
| `src/`           | The Worker. It shares `src/account/` with the app           |
| `migrations/`    | The tables, and later changes to them                       |
| `test/`          | Tests against a local database (part of `npm test`)         |
| `wrangler.jsonc` | The configuration, with a `test` part for the browser tests |

## Run It on Your Computer

`npm run service:test` starts it at http://localhost:8787 with a database in `service/.wrangler/`. The browser tests start it by themselves. It needs no Cloudflare account.

## Publish It

The deploy workflow publishes it on every push to `main`, before the site. It creates the database the first time, applies new migrations, and checks that the service answers. Started by hand on another branch, the workflow publishes only the photos and the service.

It needs two repository secrets: `R2_ACCOUNT_ID`, which the photos use too, and `CLOUDFLARE_API_TOKEN`. To make the token, open **My Profile > API Tokens > Create Token > Create Custom Token** at Cloudflare, and give it these permissions:

| Scope   | Permission      | Access |
| :------ | :-------------- | :----- |
| Account | Workers Scripts | Edit   |
| Account | D1              | Edit   |
| Zone    | Workers Routes  | Edit   |

Limit the token to the one account, and to the zone `obnubil8.click`.

## When a Player Writes

Players, and parents of players, can write to the address in the privacy note to have an account deleted or to ask what is in it. They give the player number from the account screen, which is the start of the account's ID. Use the console of the database `duckdeck-accounts` in the Cloudflare dashboard, and replace `1234abcd` with the number in small letters.

Look first, and go on only when exactly one account comes back:

```sql
SELECT id, records, profile, created_month, used_month FROM accounts WHERE substr(id, 1, 8) = '1234abcd';
```

Then delete it with its full ID. Everything else that belongs to the account goes with it:

```sql
DELETE FROM accounts WHERE id = '<full ID>';
```

Anyone who knows the number could ask for this, but only the player's own device shows it. The answers are compressed, so this does not show them. The player can see their own results in the app.

## When Something Goes Wrong

- **The daily limit is reached:** the app says that it could not reach the account, and tries again later. Nothing is lost.
- **The database is damaged:** D1 can go back to any minute of the last seven days: `npx wrangler d1 time-travel restore duckdeck-accounts --timestamp=<time>`. This also brings back accounts that were deleted since then, so delete those again.
