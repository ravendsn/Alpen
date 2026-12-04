# Test guide

## Automated checks

From the repository root with Node.js 22.13.0 or newer:

```sh
npm ci
npm test
```

`npm test` syntax-checks the application and runs both smoke suites over HTTP. It starts the servers on ephemeral loopback ports and seeds a different temporary SQLite file for each suite. It removes its fixtures on exit and can be run repeatedly alongside your usual local server. Expect exit code `0` and two `"passed": true` results. The command uses SQLite even if the shell or `.env` contains production settings.

| Check | Coverage |
| --- | --- |
| `npm run check` | Node startup, app shell, PostgreSQL adapter, browser script, local tools, and smoke scripts parse. |
| `npm run smoke:m2` | SQLite foreign keys and reserved stock constraint. Role access, signup and decisions, account changes, profile photos, catalog and images, scoped orders, duplicate submission, held reservations, approval, fulfillment, return and retry, cancellation, stockout replay, and the M6 stub. |
| `npm run smoke:m3` | Served HTML, CSS, JavaScript and logo. Feedback queue filtering, KPIs, movers, trend granularity, ABC/Pareto, days of stock, unmet demand, returns by reason, alerts, Today's Actions, and live event delivery. |

Use `npm test` for routine runs. To run a single smoke script directly, set `DB_PATH` to a disposable SQLite filename, leave `DATABASE_URL` empty, set `NODE_ENV` to `test`, and run `npm run seed` before the first run and each rerun. The individual smoke scripts use the configured file and make changes to it.

## Browser acceptance

Start a fresh SQLite demo using the [README setup](../README.md#quick-start). Use a separate browser profile, private window, or account switch when a second role is required. Capture the order number and numeric ID before moving between screens. Use your own test customer or the seeded demo addresses. Check the app at desktop and narrow mobile widths, including keyboard navigation, form validation, modal dismissal, and scrollable tables.

| Area | Steps | Expected result |
| --- | --- | --- |
| Landing and access | Navigate the landing page, sign in with an invalid password, and request an account through **Get Started**. Try signing in before approval. In **Admin console**, approve it with a role and retry. Decline a separate request. | Navigation works, invalid sign-in shows feedback, pending and declined requests cannot enter, and the approved account sees its assigned workspace. |
| Account and profile | As Admin, use **Add user** and sign in with the created account. Edit that test account and deactivate it. Use the account menu to add and switch remembered accounts, sign out, and upload, replace, and remove a JPEG, PNG, or WebP profile photo. Try an unsupported type. | Role changes and deactivation take effect. Switching requires sign-in and the photo belongs to the current account. Unsupported images show validation. |
| Catalog and stock | As Office, add a product with a valid image and archive and restore it. As Admin, edit its details and replace the image. Open the product details and view movements. As Warehouse, exercise stock receipt and adjustment with the [API steps below](#stock-receipt-and-adjustment). | Uploaded images display, historical references survive archiving, archived products are unavailable in the order picker, and stock figures and movements match the operations. |
| Customer and receipt | As Agent, create a customer with a valid email and phone, then use the order desk to select a customer and add a product. Try an invalid email or a customer missing an email. Submit an in-stock, low-value order above the reorder level. Open the receipt and use Print and Email preview. | Invalid details show validation. Adding a cart line leaves stock alone. Submission gives `APPROVED`, increases `reserved`, and leaves `on_hand` unchanged. The receipt shows the order and opens a prefilled email draft. |
| Approval and hold | On a fresh seed, submit 16 cases of Lager Beer 330ml (`BEER-330`) if 16 are available. This reaches PHP 20,000. As Office or Manager, hold it with a note, then approve it from the same queue. Submit a second flagged order on a fresh fixture or use remaining stock to bring a product below its reorder level, and reject it with a note. | Flagged orders enter **Approval queue**. Held orders remain visible with their reservation. Approved orders move to fulfillment. Rejection restores the affected availability. |
| Order scope and cancellation | Find the agent's created order in **My orders** by number or status. Sign in as `agent2` and verify it is absent. As the creating agent or Office, cancel a separate order that has not entered picking. | Agents see their own orders. Cancellation records the reason and releases the active reservation. |
| Stockout and replay | Request more units than a product has available. Check **Lost demand** in Business Signal. For detailed shortages and exact HTTP replay behavior, run `npm test` or query `/api/analytics/unmet-demand`. | The request is blocked without creating an order. The API records unmet demand and replays the same result for an identical retry. |
| Pick, pack, and dispatch | As Warehouse, open **Fulfillment board**. Generate the approved order's pick list, select **Mark packed**, then **Dispatch order**. Use **See more** to expand a long column. | The card moves through **To pick**, **Packed**, and **Dispatched**. The order becomes `FULFILLED`. Both `on_hand` and `reserved` drop by the dispatched units. |
| Return | In **Returns desk**, load the fulfilled numeric order ID. For an order with at least two units, return one with a reason and **restock** selected. Return another as non-restockable. Try to return more than dispatched using a partially returned order. | The order becomes `PARTIALLY_RETURNED` and then `RETURNED` when all units are returned. Only the restockable line increases `on_hand`. The app prevents or rejects excessive quantities. |
| Issues and follow-ups | Create an issue, move it to **In progress**, then close it with a resolution. Search the issue history. From order details, use **Send follow-up**, then open the notification and export its report. | Issues move from the active queue into history. The browser-local follow-up appears in its notification feed and can be downloaded as HTML or printed. |
| Analytics, alerts, and audit | Open **Command center** as Manager or **Analytics** as Office. Review the comparison to the prior period, sales trend, ABC/Pareto, fast movers, and **Today's Actions**. Use the [analytics API](api.md#m7--analytics-and-alerts) for custom date ranges, days of stock, detailed shortages, and returns by reason. Keep a manager session open while another role changes stock or order status. Inspect Admin audit activity. | Net revenue reflects dispatched orders and returns. Low stock and aging items appear where applicable. A live event arrives, and the audit trail identifies the matching operations. |
| Settings API | On a disposable fixture, use the session cookie from an Admin sign-in to read `GET /api/settings`. Use `PATCH /api/settings/high_value_threshold_cents` with `{ "value": "50000" }`. Submit an in-stock order worth at least PHP 500 as Agent or Office. Restore the original setting after the check. | The settings read reflects the new threshold and the order requires approval. Manager can read settings and receives `403` when attempting to change one. |
| Optional intake | Run `npm test` or call `GET /api/intake/drafts` while signed in as Agent, Office, or Admin. | The stretch endpoint returns `501 FEATURE_NOT_IMPLEMENTED`. Manual order entry remains available. |

## Stock receipt and adjustment

This PowerShell sequence uses a disposable seeded demo. Change the origin if your server uses a different port. Admin credentials can also be used for these operations.

```powershell
$api = 'http://localhost:3000/api'
Invoke-RestMethod "$api/auth/login" -Method Post -ContentType 'application/json' `
  -Body (@{ username = 'warehouse1'; password = 'warehouse1234' } | ConvertTo-Json) `
  -SessionVariable warehouse | Out-Null
$product = (Invoke-RestMethod "$api/products?is_active=true" -WebSession $warehouse).data[0]
$received = (Invoke-RestMethod "$api/stock/receive" -Method Post -WebSession $warehouse `
  -ContentType 'application/json' -Body (@{ product_id = $product.id; qty = 5; reason = 'Test receipt' } | ConvertTo-Json)).data
$adjusted = (Invoke-RestMethod "$api/stock/adjust" -Method Post -WebSession $warehouse `
  -ContentType 'application/json' -Body (@{ product_id = $product.id; delta = -1; reason = 'Test count' } | ConvertTo-Json)).data
$adjusted
Invoke-RestMethod "$api/products/$($product.id)/movements" -WebSession $warehouse
```

Compare the values. `on_hand` increases by five on receipt and drops by one on adjustment. `reserved` stays constant, and `available` equals `on_hand - reserved`. To exercise the guard, send another adjustment with the numeric `delta` set to `-($adjusted.available + 1)`. Expect `409 STOCK_BELOW_RESERVED` and the same balance after the rejected request.

## Hosted staging

Use a dedicated staging service and database for workflows that write data.

1. Confirm the Render release used the intended commit and applied all pending Supabase migrations. Open the root URL and `/api/health`. Expect HTTP 200 and `data.status` equal to `ok`.
2. Sign in with a staging administrator and verify that a valid session persists after a page reload. Create staging accounts and check at least one protected route for each role.
3. Upload a product image and a profile photo. Create a test customer and stock, then run order submission, hold and approve, dispatch, and both return types. Check the resulting balance and audit trail.
4. Verify analytics for the date of dispatch, image persistence after reload, and one live event from another signed-in role. The browser's Network tab should show a connected `/api/alerts/stream` with a `text/event-stream` response.
5. Record the commit, test date, database target, and each pass or failure. The local SQLite suite and local PostgreSQL migration checks do not cover the hosted pooler, TLS, or Render routing.
