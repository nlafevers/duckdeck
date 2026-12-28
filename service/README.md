# Results Service

The service keeps players' accounts, so that they can take their progress to other devices. It is a Cloudflare Worker with a D1 database, on the free plan (D-098). What an account holds and why is in D-095 to D-097 and in `DESIGN.md` §5.3.

It also picks the round of the daily challenge, scores it, and keeps the leaderboard (D-103, D-104). For the questions it reads `daily/pool.json` from the live site. When a player shares a photo, it asks iNaturalist about the license and the species, and keeps a list for the monthly workflow (D-105).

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

It needs two repository secrets: `R2_ACCOUNT_ID`, which the photos use too, and `CLOUDFLARE_API_TOKEN`. To set up a new Cloudflare account:

1. Open the [Workers page](https://dash.cloudflare.com/?to=/:account/workers-and-pages) once. This gives the account a `workers.dev` address. The service does not use it, but Cloudflare runs the daily clean-up only for accounts that have one.
2. Create a token from [this form](https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22workers_scripts%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22d1%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22workers_routes%22%2C%22type%22%3A%22edit%22%7D%5D&accountId=%2A&zoneId=all&name=DuckDeck%20deploy), without an expiration date. The link fills in the permissions to edit **Workers Scripts** and **D1** in the account, and **Workers Routes** in the zone.
3. Save it as the repository secret `CLOUDFLARE_API_TOKEN`. Cloudflare shows it only once.

## Results of All Players

The workflow **Results of all players** reads the answers once a month, with the same two secrets (D-099). It also reads what players say about uncertain photos (D-106), and adds the photos that players shared to `content/shared-photos.json`. The summary on the page of each run says how many accounts are in use (D-112). It opens a pull request, which the repository has to allow once: under [Settings, Actions, General](https://github.com/nlafevers/duckdeck/settings/actions), check **Allow GitHub Actions to create and approve pull requests**. What to do with the pull request is in [`content/README.md`](../content/README.md).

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

To take a player off the leaderboard without deleting the account:

```sql
DELETE FROM scores WHERE account = '<full ID>';
DELETE FROM totals WHERE account = '<full ID>';
UPDATE accounts SET name = NULL WHERE id = '<full ID>';
```

Anyone who knows the number could ask for this, but only the player's own device shows it. The answers are compressed, so this does not show them. The player can see their own results in the app.

## When Something Goes Wrong

- **The daily challenge does not load:** open https://nlafevers.github.io/duckdeck/daily/pool.json. When it is missing, the site was not published completely, so run the deploy workflow again.
- **The daily limit is reached:** the app says that it could not reach the account, and tries again later. Nothing is lost.
- **The database is damaged:** D1 can go back to any minute of the last seven days: `npx wrangler d1 time-travel restore duckdeck-accounts --timestamp=<time>`. This also brings back accounts that were deleted since then, so delete those again.
