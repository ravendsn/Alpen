# Deployment and local operations

## Environment variables

Copy [`.env.example`](../.env.example) for local work. Values already set in the process environment take precedence over `.env`. Keep deployment secrets in the Render environment settings.

| Variable | Local demo | Hosted service |
| --- | --- | --- |
| `PORT` | Defaults to `3000`. Use the same port in the browser URL. | Provided by Render. |
| `DB_PATH` | SQLite file, default `./data/order-pulse.db`. Relative paths resolve from the repository root. | Used only by local SQLite commands. |
| `DATABASE_URL` | Leave empty to use SQLite. | Required in production. Use the Supabase PostgreSQL session pooler URI. |
| `SESSION_SECRET` | Used to sign local session cookies. Regenerate if sharing a development instance. | Render Blueprint generates the secret. Production startup requires at least 32 characters. Changing it invalidates current sessions. |
| `ALPEN_ADMIN_PASSWORD` | Leave empty when using the local seed accounts. | At least 16 characters when the PostgreSQL database has no active Admin. Used to create `alpen-admin` on first start. |
| `NODE_ENV` | `development` for normal local use. `npm test` selects `test`. | `production` enables production startup checks and Secure session cookies. |

## Render with Supabase PostgreSQL

1. Create or select the target Supabase project. Apply the pending migrations in filename order using your Supabase migration workflow. For a fresh database, apply all three files listed below. For an existing deployment, check the migration history and apply only pending files. [Supabase migrations](https://supabase.com/docs/guides/deployment/database-migrations)
2. In Supabase **Connect**, select **Session pooler** on port `5432`. Copy the connection URI into Render's `DATABASE_URL`. URI-encode any reserved characters in the database password. Express connects directly to PostgreSQL using verified TLS and the private `alpen` schema. [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. Create or update the Render service from [`render.yaml`](../render.yaml). The Blueprint targets `main`, uses `npm ci` to build, runs `npm start`, and checks `/api/health`. Set Auto-Deploy to **On Commit** if deployment should follow merges into `main`. For a release that needs a schema change, apply the migration before merging. [Render Blueprint reference](https://render.com/docs/blueprint-spec)
4. Set `ALPEN_ADMIN_PASSWORD` in Render. On an empty database, sign in as `alpen-admin` using that first-start password. If an active administrator already exists, sign in with the stored account credentials. Updating the environment variable alone does not change a stored password.
5. Open the Render service URL and its `/api/health` endpoint. Expect an HTTP 200 with `data.status` equal to `ok`. Create dedicated staging accounts through the Admin console before checking protected workflows. [Hosted verification checklist](testing.md#hosted-staging)

| Migration | Purpose |
| --- | --- |
| [`20261203075318_alpen_initial_schema.sql`](../supabase/migrations/20261203075318_alpen_initial_schema.sql) | Creates the private `alpen` schema, business tables, views, roles' access restrictions, and default settings. |
| [`20261204004449_account_access_and_photos.sql`](../supabase/migrations/20261204004449_account_access_and_photos.sql) | Adds access requests and profile photo storage. |
| [`20261204022416_product_images.sql`](../supabase/migrations/20261204022416_product_images.sql) | Adds nullable image columns for products. |

The seeded demo is local. Provision hosted products, customers, stock, and user accounts through authorized workflows. A new hosted analytics dashboard populates as orders are dispatched. The browser uses Chart.js from jsDelivr for live charts. SSE uses the application process's event bus, so browser clients receive events from the instance serving their stream. Follow-up notices and their downloadable HTML reports are browser-local. Shared issue tracking uses the **Issues & feedback** screen.

## Local recovery and troubleshooting

| Symptom | Check |
| --- | --- |
| `node:sqlite` is unavailable | Run `node --version` and use Node 22.13.0 or newer. Run `npm ci` after selecting the intended Node version. |
| The landing page loads but the API is unreachable | Start Express and check `/api/health`. On a custom local port append `/?apiBase=/api` to the Express origin. With Live Server, use the same hostname for Express and Live Server, such as `localhost` for both. |
| Demo sign-in fails | Check the SQLite `DB_PATH` and leave `DATABASE_URL` empty. On a new disposable database, run `npm run seed`. For an existing SQLite database, use the recovery tool below. |
| A customer cannot be used on an order | Add a valid email in **Customers** as Office or Admin. Older demo records can use the scoped repair below. |
| Hosted startup fails | Confirm all pending migrations, the session pooler URI, and the Render secret settings. Check Render service logs and run the health check again after redeploying. |
| Business Signal shows empty charts | Verify there are dispatches in the dashboard's displayed date range and that the Chart.js script loaded. Seed history is generated relative to the date the seed ran. |

To recover a **local SQLite** administrator, confirm that `DB_PATH` points to the intended file and set `ADMIN_USERNAME` and `ADMIN_PASSWORD` in your shell environment. The password must be 12–200 characters without surrounding whitespace. Use one command for the appropriate case, then clear those environment variables.

```sh
npm run admin:recover -- --bootstrap
npm run admin:recover -- --reset
```

`--bootstrap` creates the first Admin when the database has no Admin account. `--reset` requires an existing active Admin matching `ADMIN_USERNAME`. Both use the standard password hash and write an audit entry when they change the database.

To preview and fill blank emails for known local demo customers:

```sh
npm run repair:demo-emails -- --dry-run
npm run repair:demo-emails
```

The repair fills only eligible blank demo addresses and preserves existing customer email values. SQLite also adds supported compatibility columns on startup. Keep a backup of an existing local database before using it with a newer version.
