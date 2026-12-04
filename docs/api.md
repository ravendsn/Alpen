# Alpen API reference

The API is served under `/api` on the Express origin. This page lists the mounted routes and the roles that can call them. The [test guide](testing.md) and [smoke scripts](../scripts/) show complete workflow examples.

## HTTP conventions

- `GET /api`, `GET /api/health`, `POST /api/auth/login`, and `POST /api/auth/signup` are public. Sign-in sets the `op_session` HTTP-only cookie. Send it with protected requests. Production adds the `Secure` flag and serves the app over HTTPS.
- Use `Content-Type: application/json` for JSON request bodies. Success responses use `{ "data": ... }`. Paginated lists also return `meta` with `page`, `limit`, and `total`, and generally default to page 1 and 20 results with a maximum page size of 100. Image routes return bytes and SSE returns an event stream.
- Errors use `{ "error": { "code": "…", "message": "…", "details": … } }`, with `details` supplied when available. Typical statuses are `400` for validation, `401` for missing or invalid sign-in, `403` for role or account restrictions, `404` for missing or inaccessible records, `409` for conflicts, `422` for business-rule validation, and `429` for rate limiting.
- Order submission and return creation require an `Idempotency-Key` UUID. Retry the same request with the same key and unchanged JSON. Stored retries include `Idempotency-Replayed: true`. Reusing a key with a different body or endpoint returns `422 IDEMPOTENCY_KEY_REUSED`.
- Money fields ending in `_cents` carry integer centavos. Query dates use `YYYY-MM-DD`. The server records timestamps in UTC.

Role names below match the API. **Signed in** includes all five roles unless a row specifies an additional restriction.

## M1 · Access and administration

| Method and path | Role | Inputs and behavior |
| --- | --- | --- |
| `GET /api`, `GET /api/health` | Public | Service readiness and database-backed health |
| `POST /auth/signup` | Public | `username`, `full_name`, `password`. Creates a pending access request. |
| `POST /auth/login` | Public | `username`, `password`. Returns the active user and sets the session cookie. |
| `GET /auth/me`, `POST /auth/logout` | Signed in | Read current account or clear the session cookie. |
| `PUT /auth/me/profile-photo`, `DELETE /auth/me/profile-photo` | Signed in | Upload `{ "data_url": "data:image/png;base64,…" }` or remove your own photo. JPEG, PNG, or WebP up to 512 KB. |
| `GET /signup-requests` | ADMIN | `status` can be `PENDING` (default), `APPROVED`, `DECLINED`, or `ALL`. |
| `POST /signup-requests/:id/approve`, `POST /signup-requests/:id/decline` | ADMIN | Approve with `{ "role": "AGENT" }` or decline with `{}`. |
| `GET /users` | ADMIN | Filters `role` and `is_active`. |
| `POST /users` | ADMIN | Create a sign-in account with `username`, `full_name`, `password`, and `role`. |
| `PATCH /users/:id` | ADMIN | Update `full_name`, `password`, `role`, or `is_active`. |
| `GET /audit-log` | MANAGER, ADMIN | Filters `action`, `entity_type`, `entity_id`, `actor_id`, `from`, `to`. |
| `GET /settings`, `PATCH /settings/:key` | MANAGER or ADMIN to read, ADMIN to update | Update an existing setting with `{ "value": "2000000" }`. |

## M2 · Product and inventory

| Method and path | Role | Inputs and behavior |
| --- | --- | --- |
| `GET /products` | Signed in | Filters `q`, `category`, `is_active`, and `below_reorder`. Rows include derived availability. |
| `GET /products/:id`, `GET /products/:id/image` | Signed in | Product detail or uploaded image. The browser can show a bundled thumbnail when an uploaded image is absent. |
| `POST /products` | OFFICE, ADMIN | `sku`, `name`, `unit`, `unit_price_cents`, `image_data_url`. Optional `category`, `reorder_level`, and `initial_on_hand`. Starting stock is Admin-only. Images follow the same type and size limits as profile photos. |
| `PATCH /products/:id` | ADMIN, OFFICE | Admin can edit catalog fields and image. Office can set `is_active` to archive or restore. |
| `GET /products/:id/movements` | OFFICE, WAREHOUSE, MANAGER, ADMIN | Stock change ledger for a product. |
| `POST /stock/receive` | WAREHOUSE, ADMIN | `{ "product_id": 1, "qty": 5, "reason": "Delivery received" }` |
| `POST /stock/adjust` | WAREHOUSE, ADMIN | `{ "product_id": 1, "delta": -1, "reason": "Physical count" }`. Adjustments below reserved stock return `409 STOCK_BELOW_RESERVED`. |

## M3–M4 · Customers, orders, and approval decisions

| Method and path | Role | Inputs and behavior |
| --- | --- | --- |
| `GET /customers` | AGENT, OFFICE, MANAGER, ADMIN | List active customers. Optional `q` searches names, emails and phone numbers. |
| `POST /customers`, `PATCH /customers/:id` | AGENT, OFFICE, ADMIN to create, OFFICE or ADMIN to update | Creation requires `name` and valid `email`. Optional `customer_type`, `contact_no`, and `address`. Updates can include `is_active`. |
| `POST /orders` | AGENT, OFFICE | `customer_id`, `items` with `product_id` and `qty`, optional `notes` and `channel` (`WEB` default). Requires idempotency. |
| `GET /orders`, `GET /orders/:id` | Signed in | Agents see only their own orders. Lists support `status`, `customer_id`, `agent_id`, `q`, `from`, and `to`. |
| `POST /orders/:id/cancel` | AGENT, OFFICE, MANAGER, ADMIN | `{ "reason": "Customer request" }`. Agent order scope applies. |
| `GET /approvals` | OFFICE, MANAGER, ADMIN | Returns pending and held decisions. Optional `status` is `PENDING` or `ON_HOLD`. Optional `aging` filters by the configured age threshold. |
| `POST /approvals/:id/approve`, `POST /approvals/:id/hold`, `POST /approvals/:id/reject` | OFFICE, MANAGER, ADMIN | Decision uses **approval ID**, separate from order ID. `note` is required for hold and reject. Send `{}` for approval without a note. |

This example uses seeded local IDs.

```json
{
  "customer_id": 1,
  "items": [{ "product_id": 1, "qty": 2 }],
  "notes": "Deliver during business hours"
}
```

On success, the order includes its computed total, status and items. On `409 INSUFFICIENT_STOCK`, the API reports shortages in `error.details.lines`, logs unmet demand, and leaves orders and reservations untouched. The replay of that stockout preserves the original result.

## M5 · Fulfillment, returns, and feedback

| Method and path | Role | Inputs and behavior |
| --- | --- | --- |
| `POST /orders/:id/pick-list` | WAREHOUSE, ADMIN | Generate from an approved order. |
| `GET /pick-lists`, `GET /pick-lists/:id` | OFFICE, WAREHOUSE, MANAGER, ADMIN | Retrieve pick lists. The list supports `status`. |
| `POST /pick-lists/:id/pack`, `POST /orders/:id/dispatch` | WAREHOUSE, ADMIN | Pack by pick-list ID. Dispatch the packed order by order ID. |
| `POST /orders/:id/returns` | OFFICE, WAREHOUSE, ADMIN | `items` with `order_item_id`, `qty`, `reason_code`, `is_restockable`, plus optional top-level `note`. Requires idempotency. |
| `GET /returns`, `GET /returns/:id` | OFFICE, WAREHOUSE, MANAGER, ADMIN | Read return records and their items. The list supports `order_id`, `from`, and `to`. |
| `GET /feedback-cases`, `POST /feedback-cases`, `PATCH /feedback-cases/:id` | OFFICE, WAREHOUSE, MANAGER, ADMIN | Create with `description` and optional `case_type`, `priority`, `customer_id`, `order_id`, `product_id`, and `assigned_to`. Update status, resolution, or assignee. List supports `q`, `priority`, and comma-separated `status` values. |

Return reasons are `DAMAGED`, `EXPIRED`, `WRONG_ITEM`, `CUSTOMER_REFUSED`, `OVERDELIVERED`, and `OTHER`. Total returned quantity is limited to the dispatched quantity for each order item. Feedback statuses are `OPEN`, `IN_PROGRESS`, `RESOLVED`, and `CLOSED`.

## M6 · Intake bridge (stretch)

`POST /intake/parse`, `GET /intake/drafts`, `PATCH /intake/drafts/:id`, `POST /intake/drafts/:id/confirm`, and `POST /intake/drafts/:id/discard` return `501 FEATURE_NOT_IMPLEMENTED` to AGENT, OFFICE, and ADMIN. Other authenticated roles receive `403`.

## M7 · Analytics and alerts

| Method and path | Role | Inputs and behavior |
| --- | --- | --- |
| `GET /analytics/overview` | OFFICE, MANAGER, ADMIN | KPI cards and period-over-period change |
| `GET /analytics/movers` | OFFICE, MANAGER, ADMIN | Fast and slow products, with optional `limit`; each includes its SKU and whether a catalog image is available |
| `GET /analytics/sales-trend` | OFFICE, MANAGER, ADMIN | `granularity=day` or `week` |
| `GET /analytics/abc` | OFFICE, MANAGER, ADMIN | Cumulative product revenue classes and cutoff metadata |
| `GET /analytics/days-of-stock` | OFFICE, MANAGER, ADMIN | Optional `risk_only=true` |
| `GET /analytics/unmet-demand` | OFFICE, MANAGER, ADMIN | Group by `product`, `customer`, or `day` |
| `GET /analytics/returns-by-reason` | OFFICE, MANAGER, ADMIN | Return quantities and value by reason |
| `GET /actions` | OFFICE, MANAGER, ADMIN | Ranked operational actions |
| `GET /alerts` | Signed in | Optional `type=LOW_STOCK` or `type=AGING_APPROVAL` |
| `GET /alerts/stream`, `GET /stream` | Signed in | `text/event-stream` with a connection comment and periodic heartbeat. Stock events reach all roles, order events respect agent ownership, and approval aging events are available to Office, Manager, and Admin. |

Analytics and actions accept optional `from` and `to` query dates. See the [data model](erd.md) for metric definitions.
