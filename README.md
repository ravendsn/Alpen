# Order-Flow
Web-based inventory and sales order management system uniting sales, office, and warehouse teams to replace fragmented texts, emails, and spreadsheets. Features real-time stock, order approvals, pick lists, dispatches, returns, and a dashboard for daily orders, fast-moving items, and low-stock alerts to improve fulfillment.

## Project structure

`Order-Flow/`
├─ package.json / package-lock.json
├─ .env.example
├─ README.md
├─ AGENTS.md / DESIGN-linear.app.md
├─ schema.sql                         # canonical SQLite schema and M7 read-only views
├─ public/
│  ├─ index.html                      # shared SPA shell: landing, sign-in, and workspace
│  ├─ css/app.css                     # shared design system and responsive styling
│  ├─ js/app.js                       # role-based views, navigation, and API client
│  └─ assets/                         # brand, hero, and SKU-mapped product imagery
│     └─ products/                    # product thumbnails keyed by seeded SKU
├─ data/                              # local SQLite database (generated/ignored)
│
├─ docs/
│  ├─ api.md                           # API contract
│  ├─ erd.md                           # schema documentation
│  ├─ diagrams/order-flow-flowchart.md # canonical order flow
│  ├─ demo-script.md
│  ├─ rubrics.md                      # IT 314 rubric readiness review
│  ├─ MASTER-IMPLEMENTATION-PROMPT.md
│  └─ ORDER-PULSE-DESIGN-DIRECTION.md
│
├─ server/
│  ├─ server.js                        # starts the HTTP server
│  ├─ app.js                           # Express app and /api mount
│  ├─ routes.js                         # mounts implemented module routers
│  ├─ config/{env.js,constants.js}
│  ├─ db/connection.js                  # SQLite connection and transactions
│  ├─ shared/
│  │  ├─ audit/service.js
│  │  ├─ events/{event-bus.js,event-names.js}
│  │  ├─ errors/{app-error.js,error-codes.js}
│  │  ├─ middleware/                    # auth, roles, validation, idempotency, errors
│  │  ├─ http.js
│  │  ├─ idempotency-store.js
│  │  └─ utils/password.js
│  └─ modules/
│     ├─ access-admin/routes.js         # M1
│     ├─ product-inventory/routes.js    # M2; stock/service.js is the stock writer
│     ├─ order-management/{routes.js,service.js}  # M3
│     ├─ approval-exceptions/routes.js  # M4
│     ├─ fulfillment/routes.js          # M5
│     ├─ intake-bridge/routes.js        # M6 stretch stubs
│     └─ analytics-alerts/{routes.js,service.js}  # M7 read-only analytics and SSE
│
└─ scripts/
   ├─ seed.js                           # schema initialization and demo data
   ├─ repair-demo-customer-emails.js    # non-destructive repair for known demo rows
   ├─ smoke-milestone2.js               # M1–M2 end-to-end verification
   └─ smoke-milestone3.js               # M3 analytics and SSE verification

All seven module paths are now implemented and mounted. M7 performs read-only
SQLite queries and forwards internal event-bus updates through the authenticated
SSE endpoints; it does not write stock or bypass M2.

The browser app intentionally uses one shared HTML shell: role-specific screens
are rendered by the client based on the signed-in user's permissions, keeping
authentication, navigation, and shared UI state consistent across roles.

## Demo accounts

These accounts are created by `npm run seed` and are also available through the
login screen’s demo-account shortcuts:

| Role | Username | Password |
|---|---|---|
| Agent | `agent1` | `agent1234` |
| Agent | `agent2` | `agent1234` |
| Office | `office1` | `office1234` |
| Warehouse | `warehouse1` | `warehouse1234` |
| Manager | `manager1` | `manager1234` |
| Admin | `admin1` | `admin1234` |

Run `npm run seed` only when you intentionally want to recreate the demo
database; it resets the configured SQLite database before inserting the sample
accounts and historical data.

Demo customer records seeded by `scripts/seed.js` include receipt email
addresses. New customers must provide a valid email before they can be used in
the order desk; contact numbers accept phone-safe formatting. After an order is
submitted, **Email preview** opens a prefilled `mailto:` draft. A Gmail/SMTP
provider is not configured in this local demo, so the final send remains in the
user's mail client.

If an existing database was created before customer emails were added, repair
only the documented demo rows without resetting orders or stock:

```bash
npm run repair:demo-emails
```

Use `node scripts/repair-demo-customer-emails.js --dry-run` to preview eligible
rows. Existing emails are preserved, and custom customers remain untouched until
an Office or Admin user adds a real address from the Customer directory. Orders
cannot be submitted for a customer without an email address.

## Account access and profile photos

**Get Started** submits a pending access request; an Admin must assign a role
and approve it before the account can enter the workspace. The shared account
menu supports adding an existing account, switching accounts after signing in
again, and signing out. Remembered account details never include passwords.

Users can upload, replace, or remove their own JPEG, PNG, or WebP profile photo
from the account menu (maximum 512 KB). The photo is scoped to the signed-in
account; accounts without one display a neutral avatar icon.

## Run locally

From the repository root, start the Express server:

```bash
npm start
```

Open `http://localhost:3000/`. Express serves both the frontend and `/api` from
the same origin.

To use VS Code Live Server instead, keep `npm start` running in a separate
terminal and open `public/index.html` with Live Server. If Live Server serves
the repository root on port 5500, the app URL is
`http://localhost:5500/public/index.html` (use your configured port if it
differs). The client automatically sends API requests to port 3000 for local
Live Server origins. Do not open the repository root on port 5500; that path
does not serve the app's `public/` assets. Product cards use uploaded product
images when present, then resolve seeded thumbnails from
`public/assets/products/` by SKU and fall back to the generated bottle mark if
an image is missing or fails to load. Office and Admin users can add products
with a required JPEG, PNG, or WebP image (up to 512 KB) and archive or restore
products from Product Catalog. Archiving preserves historical order and stock
records. Product units are free text rather than a fixed beverage-only list,
and categories remain flexible with optional cross-industry suggestions. Admin
users can edit product details and images; product prices are entered in pesos
(for example, `1000` or `1000.00` means PHP 1,000). The system
stores prices as integer centavos. Business Signal product revenue charts use
dispatched order history, so a new product appears after it has recorded sales.

## Render and Supabase

The Render Blueprint in `render.yaml` deploys Alpen from `main` as a Node web
service. Set Render Auto-Deploy to **On Commit** to deploy new changes merged
into `main`.
Apply pending SQL migrations under `supabase/migrations/` to the target
Supabase project in filename order before deploying code that needs them. For
the product image feature, apply the `product_images` migration before merging
into an auto-deploying `main` branch. It adds nullable image columns to the
existing product table.

In Supabase, open **Connect** and choose **Session pooler** on port 5432.
Supply that URI as Render's `DATABASE_URL`, with the database password
URL-encoded if it contains URI separators. Supply a unique
`ALPEN_ADMIN_PASSWORD` of at least 16 characters. The Blueprint generates
`SESSION_SECRET`. Keep all three values in Render's environment settings.

With a new database, Alpen creates the `alpen-admin` account using
`ALPEN_ADMIN_PASSWORD` on first start. After creation, Alpen uses the
password stored for that account in Supabase. The local `npm run seed`
command creates a SQLite demo database.

After deployment, open the service's `/api/health` endpoint and sign in from
the public URL to verify the application and database connection.

## Local checks

- `npm run check` — JavaScript syntax checks for the server, client, and seed script.
- `npm run smoke:m2` — order, approval, fulfillment, return, and stockout workflow.
- `npm run smoke:m3` — analytics, alerts, SSE, and static frontend routes.

**Database Schema**

**Canonical order flow:** [docs/diagrams/order-flow-flowchart.md](docs/diagrams/order-flow-flowchart.md)

**Express skeleton**
