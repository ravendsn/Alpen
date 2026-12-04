# Alpen Operations / Order Flow

Alpen is a beverage distribution workspace built for the IT 314 Business Analytics project. It connects sales, office, and warehouse teams from customer order entry through stock reservation, approval, dispatch, and returns. Managers can use the same operational data to review sales, inventory risk, unmet demand, and exceptions.

## Quick start

Use Node.js **22.13.0 or newer** with npm. The Render configuration pins Node.js **24.23.0**. Run these commands from the repository root in a fresh local checkout.

```sh
npm ci
```

Copy the example configuration once. In PowerShell, use `Copy-Item .env.example .env`. In Bash, use `cp .env.example .env`. Leave `DATABASE_URL` empty for the SQLite demo.

```sh
npm run seed
npm start
```

Open [Alpen at localhost:3000](http://localhost:3000/) and check [API health](http://localhost:3000/api/health) for `data.status` equal to `ok`. Express serves the browser app and API. If you change the backend port, open the matching origin with `/?apiBase=/api`, such as `http://localhost:3001/?apiBase=/api`. VS Code Live Server is optional. Keep Express running on port 3000 and open `public/index.html` on the Live Server origin.

**Seeding recreates the SQLite file at `DB_PATH`.** Run it only for a fresh or disposable demo database. For an existing database, keep your `.env` and skip seeding. The [deployment and operations guide](docs/deployment.md) covers configuration, local account recovery, and demo email repair.

## Demo accounts and workflows

These credentials belong to the seeded SQLite demo. The hosted deployment uses accounts provisioned by an administrator.

| Role | Username | Demo password | Typical work |
| --- | --- | --- | --- |
| Sales agent | `agent1` or `agent2` | `agent1234` | Create orders, manage customer records, and review own orders |
| Office | `office1` | `office1234` | Enter orders, decide approvals, manage the customer and product directories, record returns, and review analytics |
| Warehouse | `warehouse1` | `warehouse1234` | Generate pick lists, pack and dispatch orders, record returns, and review inventory |
| Manager | `manager1` | `manager1234` | Review Business Signal, approval exceptions, fulfillment, and issue cases |
| Administrator | `admin1` | `admin1234` | Manage users and access requests, edit the catalog, review audit activity, and use authorized APIs |

Use **Get Started** to request access. An Admin assigns a role and approves the request, or creates an account directly. The account menu supports adding and switching accounts and managing a personal profile photo. The order desk creates a printable receipt and an **Email preview** that opens a prefilled draft in the user's mail client.

## Modules and business rules

| Module | Delivered scope |
| --- | --- |
| M1 Access and Admin | Session sign-in, role enforcement, access requests, user management, profile photos, audit log, and settings API |
| M2 Product and Inventory | Catalog, product images, archive and restore, per-product stock balances, movements, and stock receive and adjust APIs |
| M3 Order Management | Customer directory, manual order entry, scoped history, receipts, idempotent submission, cancellation, and unmet demand logging |
| M4 Approvals and Exceptions | Pending and held orders, approve, hold, reject, and aging alerts |
| M5 Fulfillment | Pick lists, packing, dispatch, partial and full returns, and feedback cases |
| M6 Intake Bridge (stretch) | Reserved API routes return `501 FEATURE_NOT_IMPLEMENTED`. Use the manual order desk. |
| M7 Analytics and Alerts | Sales and returns metrics, fast and slow movers, ABC/Pareto, days of stock, unmet demand, ranked actions, and live events over SSE |

Available stock is derived as `on_hand - reserved`. Order submission reserves stock atomically. Orders at or above PHP 20,000 by default, or with post-reservation availability below a product's reorder level, require approval. Holding keeps the reservation. Rejecting or cancelling releases it. Dispatch reduces both `on_hand` and `reserved`. Returns increase `on_hand` only for lines marked restockable. Runtime stock writes go through M2, and analytics queries are read-only. The database stores money in integer centavos and records timestamps in UTC.

## Test and demonstrate

```sh
npm test
```

This runs JavaScript syntax checks and both HTTP smoke suites. Each suite gets a separately seeded, disposable SQLite database and an ephemeral loopback port. The application does not need to be running. The [test guide](docs/testing.md) lists coverage, expected results, role-by-role browser checks, and the checks to run on a hosted staging service. Use the [demo script](docs/demo-script.md) for a short presentation walkthrough.

## Deployment and code reference

The [Render Blueprint](render.yaml) serves Alpen from `main` with Supabase PostgreSQL. Apply the [SQL migrations](supabase/migrations/) in order before deploying code that depends on them. See the [deployment and operations guide](docs/deployment.md) for the connection, first administrator, and release checks.

| Location | Contents |
| --- | --- |
| [`public/`](public/) | Shared browser shell, role-based screens, styles, and media |
| [`server/`](server/) | Express startup, module routers, data adapters, middleware, and event bus |
| [`schema.sql`](schema.sql) and [`supabase/migrations/`](supabase/migrations/) | Local SQLite schema and hosted PostgreSQL migrations |
| [`scripts/`](scripts/) | Demo seeding, checks, admin recovery, and demo email repair |
| [API reference](docs/api.md) | Routes, role requirements, payloads, and error responses |
| [Data model](docs/erd.md) | Tables, relationships, stock invariants, and derived metrics |
| [Order flow](docs/diagrams/order-flow-flowchart.md) | Business workflow from order entry through reporting |
| [Rubric readiness](docs/rubrics.md) | Project evidence mapped to the course rubric |
