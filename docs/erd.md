# Data model

[`schema.sql`](../schema.sql) defines the local SQLite database. [`supabase/migrations/`](../supabase/migrations/) defines the hosted PostgreSQL schema, including the access-request and image columns. Express uses the bundled `node:sqlite` module locally and `pg` on the hosted service. Both use matching table and view names.

## Tables and relationships

| Module | Tables | Relationships and responsibilities |
| --- | --- | --- |
| M1 Access and Admin | `users`, `signup_requests`, `settings`, `audit_log` | A signup request records its decision and deciding user. Approved signup creates a user. Settings are keyed by name. Audit records link to the actor and describe entity changes. |
| M2 Product and Inventory | `products`, `stock_levels`, `stock_movements` | A product has a numeric ID, unique SKU, unit, price, reorder level, active flag, and optional binary image. One stock row per product stores `on_hand` and `reserved`. The movement ledger records quantity deltas, actor, reason, and source. |
| M3 Order Management | `customers`, `orders`, `order_items`, `reservations`, `unmet_demand`, `idempotency_keys` | An order belongs to one customer and one submitting user. Items link to products and snapshot prices. Each order item has one reservation in the submit workflow. Stockout records capture requested, available, and missing quantities. Retry responses are keyed by user and UUID. |
| M4 Approvals | `approvals` | An order that requires review has one approval row. Auto-approved orders record their approval mode on the order. |
| M5 Fulfillment | `pick_lists`, `dispatches`, `returns`, `return_items`, `feedback_cases` | An order can have a pick list, dispatch, and multiple returns. Each return item references an order item and records quantity, reason, and restockability. Issues can link to the customer, order, product, creator, and assignee. |
| M6 Intake Bridge | `intake_drafts` | Reserved data model for stretch intake. |
| M7 Analytics and Alerts | `v_product_availability`, `v_sales_lines` | Read-only views and on-read queries support stock and sales summaries. The application event bus supplies live notifications. |

## Stock and order state

Runtime updates to `stock_levels` come from [`stock/service.js`](../server/modules/product-inventory/stock/service.js). Order submission, approval decisions, fulfillment, and returns call the stock service inside their transaction. The seed script creates a historical fixture for local testing.

| Operation | `on_hand` | `reserved` | Result |
| --- | --- | --- | --- |
| Submit valid order | Same | Increases | `APPROVED` or `PENDING_APPROVAL` |
| Submit blocked by stockout | Same | Same | Unmet demand recorded and no order created |
| Hold or approve a pending order | Same | Same | `ON_HOLD` or `APPROVED` |
| Reject or cancel | Same | Decreases | `REJECTED` or `CANCELLED` |
| Dispatch after packing | Decreases | Decreases | `FULFILLED` |
| Restockable return | Increases | Same | `PARTIALLY_RETURNED` or `RETURNED` |
| Non-restockable return | Same | Same | `PARTIALLY_RETURNED` or `RETURNED` |

The schemas enforce `CHECK (reserved <= on_hand)` and nonnegative stock. SQLite enables foreign keys on connection and uses `BEGIN IMMEDIATE` for state-changing transactions. The PostgreSQL adapter serializes application transactions with a transaction-scoped advisory lock. Available stock is always `on_hand - reserved`. Prices and monetary amounts are integer centavos, and timestamps use UTC.

## Analytics definitions

| Metric | Rule |
| --- | --- |
| Dispatched orders and net revenue | Include orders by dispatch date. Subtract returned quantities and their original line prices from net units and revenue. |
| Sales trend | Group by UTC day or Monday-start week. Include zero rows for periods without sales. |
| Fast and slow movers | Rank by net units in the selected window. Slow movers are drawn from currently stocked active products. |
| ABC/Pareto | Rank active products by positive net revenue and classify by cumulative revenue share. Default cutoffs are 80% and 95%. |
| Days of stock | Divide current availability by average net units sold per day. No recorded sales in the period yields an unknown estimate. |
| Unmet demand | For each shortage, value the requested units that were unavailable at the recorded unit price. Group by product, customer, or day. |
| Approvals and alerts | High-value threshold defaults to 2,000,000 centavos. A line whose projected availability falls below its reorder level also requires review. Pending or held approvals beyond the default four-hour threshold contribute to aging alerts. |

See the [order-flow diagram](diagrams/order-flow-flowchart.md) for the business sequence and the [API reference](api.md) for queries and role boundaries.
