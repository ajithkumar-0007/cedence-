# My workspace

Built with ML AI Code.

## Running locally (Node)

```
npm install
npm run build
npm start
```

Data lives in `data/cadence.db` (SQLite) and `data/uploads` (meal photos).

## Deploying to Cloudflare (free plan, no credit card)

No R2 bucket is needed. The database stores accounts, meals and meal photos, and Workers AI reads meal photos.

One-time setup (done once in a terminal with `npx wrangler login`, or in CI with a Cloudflare API token):

```
npx wrangler d1 create cadence-db
```

Put the database id from `d1 create` into `wrangler.jsonc` (`d1_databases[0].database_id`), then create the tables:

```
npx wrangler d1 execute cadence-db --remote --file schema.sql
```

Build and deploy:

```
npm run cf:deploy
```

The app is served from `https://cadence.<your-subdomain>.workers.dev` with HTTPS. Bindings used by the worker: `DB` (D1) and `AI` (Workers AI). Photos are kept in the `uploads` table of D1; if an R2 binding named `MEAL_PHOTOS` is added later it is used automatically.
