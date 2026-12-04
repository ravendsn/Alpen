# IT 314 demo walkthrough

## Before the presentation

- Run `npm test`, then start a seeded SQLite demo using the [README](../README.md#quick-start). Check `/api/health` and open the landing page.
- Prepare separate browser profiles for Agent, Office, Warehouse, Manager, and Admin, or use the account menu to switch. Use the [demo credentials](../README.md#demo-accounts-and-workflows).
- Check available `BEER-330` stock. Sixteen cases at PHP 1,250 per case reach the default approval threshold. Save the order's displayed number and numeric ID as you go.

## Suggested six-minute run

| Time | Presenter | Show |
| --- | --- | --- |
| 0:00–0:45 | Sales | Explain the distribution handoff and sign in as `agent1`. Show the customer directory, product availability, and order desk. |
| 0:45–1:45 | Sales | Submit the lager order and show the receipt, approval status, and reserved stock. Explain how a shortage appears in unmet demand. |
| 1:45–2:45 | Office | Sign in as `office1`. Hold the flagged order with a note, show that it remains in the queue, then approve it. Explain when cancellation or rejection releases the reservation. |
| 2:45–4:00 | Warehouse | Sign in as `warehouse1`. Generate the pick list, mark it packed, and dispatch. Load the order by numeric ID in **Returns desk** and record a one-unit return. Show how the restock checkbox affects inventory. |
| 4:00–5:15 | Manager | Sign in as `manager1`. Show sales trend, ABC/Pareto, Lost demand, and **Today's Actions**. Explain one action the displayed data supports. |
| 5:15–6:00 | Admin | Sign in as `admin1`. Show access requests, users, and recent audit entries. Summarize the outcome and identify paste-to-order as an optional stretch route. |

For Q&A, use the [order-flow diagram](diagrams/order-flow-flowchart.md) to explain reservation, [data model](erd.md) for analytics definitions, and [test guide](testing.md) for evidence. Keep the seeded SQLite demo prepared as a fallback if the hosted service is unavailable.
