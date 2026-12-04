# Alpen: A Web-Based Inventory and Sales Order Management System

Republic of the Philippines  
**Batangas State University – The National Engineering University**  
Alangilan Campus, Batangas City  
College of Informatics and Computing Sciences

A Project Study Presented to the College of Informatics and Computing Sciences

In Partial Fulfillment of the Requirements for  
**IT312: System Integration and Architecture**

**Proponents**  
De Sagun, Ralph Raven G.  
Collamar, Alexander Joshua D.  
Bongolto, Delmar G.

Section IT-BA-3105  
December 2026

# Table of Contents

- [I. INTRODUCTION](#i-introduction)
  - [I.1. Project Context](#i1-project-context)
  - [I.2. Purpose and Description](#i2-purpose-and-description)
  - [I.3. Objectives](#i3-objectives)
  - [I.4. Scope and Limitations](#i4-scope-and-limitations)
- [II. SYSTEM ANALYSIS](#ii-system-analysis)
  - [II.1. Development Model](#ii1-development-model)
  - [II.2. Schedule and Timeline](#ii2-schedule-and-timeline)
  - [II.3. Project Teams and Responsibilities](#ii3-project-teams-and-responsibilities)
    - [II.3.1. Responsibilities](#ii31-responsibilities)
- [III. SYSTEM DESIGN](#iii-system-design)
  - [III.1. System Analysis and Design](#iii1-system-analysis-and-design)
    - [III.1.1. Functional Requirements](#iii11-functional-requirements)
    - [III.1.2. Non-Functional Requirements](#iii12-non-functional-requirements)
  - [III.2. Data Flow Diagram and Other Diagrams](#iii2-data-flow-diagram-and-other-diagrams)
  - [III.3. Graphical User Interface](#iii3-graphical-user-interface)
- [IV. SYSTEM INTEGRATION](#iv-system-integration)
  - [IV.1. Integration Support](#iv1-integration-support)
    - [IV.1.1. Resources and their Allocation](#iv11-resources-and-their-allocation)
    - [IV.1.2. Training](#iv12-training)
    - [IV.1.3. Testing](#iv13-testing)
    - [IV.1.4. Change Procedures and History](#iv14-change-procedures-and-history)
- [Master Visual & Chart Checklist](#master-visual--chart-checklist)

# I. INTRODUCTION

## I.1. Project Context

A case of beverages can still be on a warehouse shelf after a sales agent has promised it to a customer. If a second agent treats the physical count as the quantity available for sale, both orders can appear feasible until the warehouse begins picking. A sales list maintained separately from the warehouse count cannot, by itself, show which cases have already been promised. The discrepancy arises at the moment an order is accepted, even when both departments have counted correctly.

Alpen addresses this handoff in beverage distribution, where products are sold in units such as cases, bottles, and packs. It distinguishes stock physically on hand from stock reserved for accepted orders. A reservation reduces the quantity available to the next buyer. Dispatch subsequently reduces the physical balance. When the distributor cannot fill a request, Alpen preserves the quantity that could not be supplied. This gives the manager evidence of demand that a sales report based on completed dispatches would otherwise omit.

## I.2. Purpose and Description

Alpen gives sales, office, and warehouse personnel a shared record of what a customer requested, what the distributor committed, and what actually left the warehouse. A sales agent or office user enters an order through a web interface. The server verifies the request against the current balance, records a reservation, and routes exceptions for a decision. Warehouse staff use the approved order to generate a pick list, record packing, and dispatch the goods. The same order lines identify the products and prices used in a subsequent return.

The intended beneficiaries are distributors whose staff coordinate orders across these functions. Agents can quote current availability and track their own orders. Office personnel can explain why an order is on hold. Warehouse personnel can distinguish an approved order from one ready for dispatch. Managers can compare net dispatched sales with unmet demand, while administrators maintain access and review audit records. Customers benefit through staff handling their orders and receipts. The five authenticated workspaces belong to distributor personnel.

## I.3. Objectives

**Overall objective.** By December 5, 2026, the proponents aim to demonstrate an integrated web system in which a beverage order can be traced from entry through reservation, review, physical fulfillment, and management reporting. The three-week plan begins on November 16, 2026. The objectives below define what the proponents aim to demonstrate by the December 5 delivery date.

| Specific objective | Acceptance evidence by December 5, 2026 |
| --- | --- |
| 1. Establish identity and data ownership. | Demonstrate the five assigned roles, identify the active user, and confirm that a second agent cannot retrieve another agent’s order. |
| 2. Establish the quantity available to promise. | For each product in the verification fixture, reconcile availability with on-hand quantity less reserved quantity. Confirm that an attempted balance with reserved quantity above on-hand quantity is rejected. |
| 3. Record each demand event once. | Submit one in-stock request and one short-stock request. Replay each with its original key. The results must show one order for the first request and one shortage entry per deficient line for the second, with no additional writes on replay. |
| 4. Distinguish approval decisions from physical custody. | Trace a flagged order through hold and approval, then through packing and dispatch. Reconcile the quantity released on a separate rejection or cancellation and the quantity restored on a restockable return. |
| 5. Interpret a completed transaction. | Reconcile one order’s net units and revenue to its dispatch and return lines, identify a shortage in the unmet-demand report, and observe one authorized stock-change event on the live stream. |

## I.4. Scope and Limitations

Alpen covers account access, product and customer records, per-product inventory, order entry, exception review, pick lists, packing, dispatch, returns, issue cases, and operational analytics. The seven-module design includes six operational modules and a reserved interface for optional intake. Its hosted design uses Render and Supabase PostgreSQL. A local SQLite configuration supports repeatable demonstrations and automated tests.

| Boundary | Consequence for operation or interpretation |
| --- | --- |
| One stock balance per product | Each product has a selling unit. The system cannot locate a case by warehouse bin or consolidate different pack sizes through a unit-conversion model. |
| An order must be fully reservable | A shortage blocks the submission as a whole. The shortage record measures units unavailable on deficient lines. Partial picking and partial dispatch are outside the documented workflow. |
| Optional paste-to-order intake | The module directory is `intake-bridge`. Its mounted routes use `/api/intake` and return a feature-disabled response for eligible callers. Manual order entry supplies the operational path. |
| Browser and network dependency | A remote workspace needs a connection to the application. The live event bus runs within the server process. A reconnecting client can read the current database state, but the stream supplies no durable cross-instance event history. |
| Operational sales measures | Revenue is based on dispatched line prices net of returns. Lost value is an estimate of unsupplied demand. Neither measure establishes cash received or a financial loss actually incurred. The receipt email feature opens a draft in the user’s mail client. |

Technical basis: `README.md`, `schema.sql`, `docs/erd.md`, `docs/api.md`, and the order, stock, and analytics services.

# II. SYSTEM ANALYSIS

## II.1. Development Model

Alpen follows an incremental development model. The first increment establishes the schema, authentication, product catalog, and stock service. This gives the order increment a dependable answer to a prerequisite question: how many units can the distributor promise? The second increment connects order entry to reservation, approval, and shortage recording. A defect at this boundary would affect every subsequent dispatch and sales total, so the team verifies the order and its reservation before integrating dispatch.

The next increment adds fulfillment and returns. Management reporting can then distinguish a promise from a sale and a returned unit from a restocked unit. The final integration work connects live notifications to the role-based interfaces, checks responsive behavior, and rehearses the handoff across roles. A fixed API contract allows frontend work to proceed alongside backend implementation. The same transaction and acceptance cases are exercised again when the hosted database adapter is introduced.

## II.2. Schedule and Timeline

The proposed three-week work plan runs from Monday, November 16, to Saturday, December 5, 2026. Week 1 establishes the stock rules and interfaces. Week 2 implements the order lifecycle and tests each handoff locally. Week 3 connects analytics and live events, verifies the hosted workflow, and prepares the system for handoff. The milestones below are planning targets. Section IV.1.4 dates the implementation changes supported by repository records.

| SDLC phase and planned window | Activities and dependencies | Evidence due |
| --- | --- | --- |
| Planning · Week 1, Nov. 16–17 | Define the distribution problem, five staff roles, scope, and acceptance objectives. Agree on responsibilities for development, interface testing, and documentation. | Scope statement, role assignments, and acceptance criteria. |
| Analysis · Week 1, Nov. 17–18 | Trace an accepted order and a shortage from agent to warehouse. Identify who may approve, cancel, dispatch, or record a return. | Role-permission matrix and order-state transitions. |
| Design · Week 1, Nov. 19–20 | Define stock ownership, schema constraints, API contracts, role screens, and fixtures for the accepted-order and shortage paths. | Nov. 20 design review: the team can trace each required stock change to M2 and each staff action to a role. |
| Development and unit testing · Week 2, Nov. 23–25 | Implement and check access, catalog, stock, order submission, and retry handling. Connect the Agent order desk to the API. | One accepted order reserves stock once. A retried shortage records no duplicate unmet demand. |
| Workflow integration · Week 2, Nov. 25–27 | Connect approval, pick, pack, dispatch, and returns. Verify the Office and Warehouse screens against the same order and reconcile movement records. | Nov. 27 local walkthrough: one order reaches dispatch, and a return produces the expected stock balance. |
| Reporting and live updates · Week 3, Nov. 30–Dec. 2 | Use dispatched and returned lines to reconcile net sales. Connect role-filtered SSE updates and compare the Manager dashboard with the underlying records. | Reconciled sales example, shortage report, and observed stock-change event. |
| Testing and implementation · Week 3, Dec. 2–4 | Run regression and cross-viewport checks. Apply pending migrations to staging, verify the Render service, and exercise the cross-role workflow. Retest any corrected failures before the release review. | Smoke results, browser observations, and staging release record. |
| Delivery and maintenance handoff · Week 3, Dec. 5 | Verify the selected revision from a fresh checkout, rehearse the demonstration, deliver the manuscript, and transfer migration instructions and regression procedures. | Release identifier, demonstration evidence, and maintenance handoff. Post-submission support window: [INSERT_VALUE: approved maintenance period]. |

**[INSERT CHART: SDLC Gantt Chart — Show three project weeks: November 16–21, November 23–28, and November 30–December 5, 2026. Plot the phase and sub-phase dates in Section II.2. Link stock design to reservation, approval to dispatch, and dispatch to analytics verification. Mark the design review on November 20, the local order walkthrough on November 27, and delivery and maintenance handoff on December 5.]**

De Sagun needs the stock and identity contracts before integrating order submission. Collamar can develop the role screens against those contracts while the backend work proceeds. Bongolto can draft the design figures in Week 1, then incorporate the developers’ walkthrough evidence as it becomes available. November 21 and 28 provide time to resolve issues from each weekly review. A reservation discrepancy takes priority over adding screens because both dispatch quantities and reported sales depend on a correct order record.

## II.3. Project Teams and Responsibilities

The three proponents divide work by the evidence each produces. The system architect owns the server-side contracts and their verification. The frontend developer translates those contracts into staff workflows and tests the interfaces across roles and screen sizes. The documentation specialist compiles the manuscript, figures, and presentation from technical records supplied by the developers.

| Proponent and title | Assigned work and deliverable |
| --- | --- |
| De Sagun, Ralph Raven G. — Lead Full-Stack Developer & System Architect | Owns the canonical SQLite schema and views, M1–M5 backend integration, the M2 atomic reservation engine, Node.js/Express REST API, idempotency protection, SSE bus, M7 analytics logic, unit and smoke testing, and deployment on Render. Maintains the boundary of the disabled M6 interface. |
| Collamar, Alexander Joshua D. — Frontend / UI/UX Developer | Owns the responsive SPA shell in `public/index.html`, `public/css/app.css`, and `public/js/app.js`. Implements the Agent, Office, Warehouse, Manager, and Admin interfaces. Leads cross-viewport checks and frontend end-to-end QA. |
| Bongolto, Delmar G. — Documentation Specialist | Prepares the SIA manuscript, checks its alignment with the template and rubric, enforces formatting standards, compiles charts and diagrams, and prepares the presentation deck. His deliverables are documentation and presentation materials. |

### II.3.1. Responsibilities

The system proponent is the Alpen project team of Section IT-BA-3105. The issuing academic unit is the College of Informatics and Computing Sciences, Batangas State University – The National Engineering University, Alangilan Campus. De Sagun is the integration contact for backend behavior and hosting. Collamar is the contact for browser behavior and frontend acceptance evidence. Bongolto is the contact for the manuscript and presentation record.

| Integration contact | Telephone for project correspondence |
| --- | --- |
| Ralph Raven G. De Sagun, Lead Full-Stack Developer & System Architect | [INSERT_VALUE: confirmed project contact number for Ralph Raven G. De Sagun] |
| Alexander Joshua D. Collamar, Frontend / UI/UX Developer | [INSERT_VALUE: confirmed project contact number for Alexander Joshua D. Collamar] |
| Delmar G. Bongolto, Documentation Specialist | [INSERT_VALUE: confirmed project contact number for Delmar G. Bongolto] |

Backend readiness for M1–M5 and M7, the M6 disabled-route contract, and the deployment record are reported by De Sagun. Collamar reports interface readiness for all five roles. Bongolto submits the compiled documentation. Formal sign-off under the revised assignments requires [INSERT_VALUE: designated approval authority for M1–M7 technical units, frontend acceptance, and final manuscript release]. Operational approval of customer orders is a separate application permission held by Office, Manager, and Admin users.

# III. SYSTEM DESIGN

## III.1. System Analysis and Design

Alpen uses a modular Node.js/Express application. Express serves the HTML, CSS, and JavaScript for a single-page application (SPA) and mounts seven server modules beneath `/api`. The browser sends JSON requests for business operations. Authentication middleware verifies the signed session cookie and looks up the user’s current account and role. The module then checks the permission and the current business state before accepting an operation. Signing in as Warehouse, for example, permits dispatch only after the order has a packed pick list.

**[INSERT CHART: System Architecture Diagram — Place the five role-based browser workspaces above the Render-hosted Express service. Label JSON REST requests, signed session checks, M1–M7, the M2 stock service, the private Supabase PostgreSQL schema, the alternative local SQLite adapter, and the one-way SSE connection from the event bus to browsers. Mark M6 disabled.]**

**Persistence and transaction boundary.** Local SQLite opens with `PRAGMA foreign_keys = ON`, enables write-ahead logging, and uses `BEGIN IMMEDIATE` for write transactions. In the hosted configuration, the PostgreSQL adapter acquires a connection, begins a transaction, obtains a transaction-scoped advisory lock, and commits or rolls back the work as a unit. Its search path selects the private `alpen` schema. Only M2 changes the running balances in `stock_levels`. Other business modules request stock changes through M2 within their transaction. This design serializes conflicting stock decisions and entails a throughput tradeoff for simultaneous writes.

**Order submission.** The client sends a customer identifier, product identifiers, positive quantities, and an `Idempotency-Key` UUID to `POST /api/orders`. The service records each accepted line’s unit price in integer centavos and checks availability for the whole request. If a line is short, it records the requested, available, and missing quantities and the missing units’ value in `unmet_demand`. It returns a conflict without creating an order. For an admissible request, M2 reserves each line with a conditional update. The order, its lines, its reservations, and its approval outcome share a transaction. A stored response keyed by user and UUID allows an identical retry to receive the original result. Reuse with a changed body or endpoint is rejected.

**Approval and custody.** A total at or above `high_value_threshold_cents` or a post-reservation quantity strictly below a product’s `reorder_level` sends the order to `PENDING_APPROVAL`. Equality with the reorder level alone does not trigger review. Other eligible orders become `APPROVED` automatically. A hold preserves the reservation. Rejection or eligible cancellation releases it. Picking and packing prepare the goods. Dispatch consumes the active reservation and reduces physical stock. A return records the reason and a restock decision for each line.

| Stock operation, for quantity q | Change in on-hand / reserved | Physical or business meaning |
| --- | --- | --- |
| Receive or submit an admissible order | Receive: +q / 0. Submit: 0 / +q. | Receiving adds physical units. Submission commits available units. |
| Hold, approve, reject, or cancel | Hold or approve: 0 / 0. Reject or cancel: 0 / −q. | Review can preserve or release the original reservation. |
| Dispatch a packed order | −q / −q | The goods leave the warehouse. Availability is unchanged because the units were already committed. |
| Return dispatched goods | Restockable: +q / 0. Otherwise: 0 / 0. | Both dispositions record returned units. Only saleable goods re-enter stock. |

**Read models and events.** The SQL view `v_product_availability` derives `available = on_hand - reserved` for active products. The view `v_sales_lines` exposes gross dispatched lines. For net figures, the analytics service joins orders and line items to returned quantities and values returns at the original unit price. It attributes the adjustment to the original dispatch period, so a later return can revise an earlier period’s net revenue. M7 computes metrics and alerts on read. An in-process event bus also publishes changes for delivery by Server-Sent Events (SSE) at `GET /api/alerts/stream`, with `GET /api/stream` as an alias. Stock events are available to all signed-in roles. Agent order events are filtered to the agent’s own orders. Aging events are limited to Office, Manager, and Admin.

| Rule or metric | Implemented default and interpretation |
| --- | --- |
| High-value review and approval aging | 2,000,000 centavos equals PHP 20,000.00. A pending or held approval becomes an aging item after more than four hours, measured from the request or the time it was placed on hold. |
| ABC revenue classification | Products with positive net revenue are ranked by contribution. Cumulative shares through 80% fall in A, through 95% in B, and above 95% in C under the default settings. |
| Days of stock left | Available units divided by average daily net units sold in the reporting period. The default look-back is 30 days. Zero sales velocity yields an undefined estimate. Stock at or below three days of cover is a risk criterion. |
| Reorder suggestion | The actions service targets 14 days of coverage. It rounds required units up, subtracts available units, and floors the suggestion at zero. The result is a recommendation for staff review. |
| Unmet demand | Shortfall equals requested quantity less available quantity on a deficient line. Multiplying the shortfall by the captured unit price gives the estimated lost value in centavos. |

Implementation references: `schema.sql`, `server/db/connection.js`, `server/db/postgres.js`, `server/config/constants.js`, and the services in `server/modules/product-inventory/stock`, `server/modules/order-management`, and `server/modules/analytics-alerts`.

### III.1.1. Functional Requirements

| Unit | Required behavior and observable result |
| --- | --- |
| M1 · Access and Admin | A person may submit an access request. An administrator assigns a role upon approval or creates an account directly. Protected operations verify identity, current account activity, and role. Authorized staff can review audit records; an administrator can update settings. |
| M2 · Product and Inventory | Signed-in users can inspect catalog availability. Authorized staff can manage products and record receipts or adjustments. Each stock mutation produces a movement. An adjustment cannot reduce the physical count below active commitments. |
| M3 · Order Management | Agent or Office selects a customer and order lines, submits once, and receives a result tied to the order or shortage. Identical retries reproduce that result. A creating agent sees their own orders. Eligible orders can be cancelled before picking. |
| M4 · Approvals and Exceptions | Office, Manager, or Admin can review flagged orders, approve them, or hold or reject them with a note. The order and approval records must agree, and the active reservation must reflect the decision. |
| M5 · Fulfillment | Warehouse or Admin generates a pick list, marks it packed, and dispatches it. Office, Warehouse, or Admin can record returns with a reason and a restock flag. The service limits cumulative returned quantities to the units dispatched. A separate feedback case can record and track an operational issue. |
| M6 · Intake Bridge | An eligible signed-in caller of a reserved intake route, such as `POST /api/intake/parse`, receives `501 FEATURE_NOT_IMPLEMENTED`. The route does not create an intake draft, order, or reservation. |
| M7 · Analytics and Alerts | Office, Manager, and Admin can retrieve revenue trends, movers, ABC classes, stock coverage, unmet demand, returns by reason, and ranked actions. Authorized subscribers receive role-filtered events. Reading analytics must leave stock, reservations, and sales records unchanged. |

### III.1.2. Non-Functional Requirements

| Quality attribute | Verifiable requirement |
| --- | --- |
| Integrity | Products must satisfy `CHECK (reserved <= on_hand)` and both balances must be nonnegative. In the verification fixture, the sum of active reservation quantities per product must equal its reserved balance. A failed transaction must leave no partial order or stock movement. |
| Repeatability | One user and key may produce only one business result. A same-body retry returns the stored status and body with `Idempotency-Replayed: true`. A mismatched retry yields `422 IDEMPOTENCY_KEY_REUSED`. |
| Access control | Session tokens have an eight-hour default lifetime. Protected endpoints return 401 for missing or invalid authentication and 403 for disallowed roles. The smoke suite also verifies that another agent’s order is inaccessible. |
| Numeric and temporal consistency | Monetary storage uses whole centavos and business timestamps use UTC. A price of PHP 1,250.00 must be represented as 125,000 centavos; a return must use the submitted line’s price. |
| Live delivery | A connected stream uses `text/event-stream`, emits keep-alive comments every 25 seconds, and releases subscriptions after disconnection. The smoke check expects a stock event within its five-second test timeout. This timeout is a test criterion, not a hosted latency guarantee. |
| Usability and operability | The same role workflow must remain accessible at desktop width and at the documented 390-pixel mobile width. Field validation, keyboard navigation, modal dismissal, and table scrolling are browser acceptance checks. The release health endpoint must respond with HTTP 200 and `data.status` equal to `ok`. |

The measurable criteria are taken from the schema, middleware, stream implementation, and test guides. A production response-time or load target requires [INSERT_VALUE: approved concurrent-user load, percentile response time, and measurement environment].

## III.2. Data Flow Diagram and Other Diagrams

**Context diagram.** The application boundary contains Alpen as a single process. The five staff roles exchange business data with it. A customer is the subject of an order entered by staff and does not sign into a customer workspace. An access applicant can also send a request before sign-in. Databases, API routes, and the event bus are internal to this view.

**[INSERT CHART: Context Diagram — Place Alpen at the center. Show Applicant sending an access request and receiving status; Agent exchanging customer details, order lines, availability, and receipt; Office exchanging order and exception decisions; Warehouse exchanging pick, pack, dispatch, and return records; Manager receiving indicators and issuing decisions; and Admin exchanging account, settings, and audit data.]**

**Level-0 data flow.** The decomposition below retains those external exchanges and identifies the stores that make each exchange traceable. A shortage and an accepted order follow different paths. Review and fulfillment ask the stock process to change balances. The reporting process reads the results of these operations.

| Process | Input, store, and output |
| --- | --- |
| 1.0 Manage access | Sign-in and administrative decisions use the identity and settings store. The process supplies session identity to protected functions and records administrative actions. |
| 2.0 Maintain inventory | Product records, receipt quantities, and stock instructions enter the catalog and inventory process. It updates balance and movement records and supplies derived availability. |
| 3.0 Record demand | Customer and line details enter the order process. It calls 2.0 and writes an accepted order and reservations, or a shortage. A successful order requiring review is passed to 4.0. |
| 4.0 Decide exceptions | An authorized decision updates the approval and order stores. A rejection invokes 2.0 to release reserved units. Approved work is visible to 5.0. |
| 5.0 Fulfill and record returns | Pick, pack, dispatch, and return inputs update fulfillment records. Dispatch and restockable returns invoke 2.0. Issue reports enter the feedback store. |
| 7.0 Analyze and notify | Sales, returns, availability, shortages, and approvals feed reporting queries. Authorized reports and filtered live notifications go to staff. Process number 6 remains reserved for the disabled M6 interface. |

**[INSERT CHART: Level-0 Data Flow Diagram — Decompose Alpen into processes 1.0–5.0 and 7.0. Label flows to identity and audit, inventory, order and shortage, approval, and fulfillment stores. Route every balance change through 2.0. Show the shortage branch and the reporting outputs to staff. Annotate 6.0 as disabled.]**

**Fishbone analysis.** The effect under study is a sales commitment that exceeds the quantity the warehouse can fulfill. The following branches are design hypotheses for the distribution scenario. They do not establish the frequency of errors at a named business. The method branch concerns the timing of reservation. The people branch concerns handoffs across roles. The measurement branch distinguishes physical and available counts; the information branch concerns stale copies of the same figure. The technology branch concerns duplicate submissions after an uncertain response. The physical-stock branch distinguishes a returned item that can be resold from one that must be recorded as damaged.

**[INSERT CHART: Fishbone Diagram — Use “promised stock exceeds fulfillable stock” as the effect. Label branches for reservation timing, sales-to-warehouse handoffs, physical versus available counts, stale records, submission retries, and the disposition of returned goods.]**

**Use cases.** All staff workspaces share sign-in. Submitting an order includes checking availability and reserving eligible lines. Exception review extends the normal workflow when either approval condition holds. Dispatch requires a packed pick list. Restocking is conditional on the selected return disposition. The Admin role can decide an exception, but the order-submission route specifically admits Agent and Office.

**[INSERT CHART: Use Case Diagram — Show Applicant requesting access and five authenticated staff actors. Associate Agent and Office with order entry, Office/Manager/Admin with exception decisions, Warehouse/Admin with pick-pack-dispatch, Office/Warehouse/Admin with returns, Manager/Office/Admin with analytics, and Admin with account administration. Show conditional manual review and conditional restocking.]**

**Entity relationships.** A product’s balance is keyed by its product ID. An order item captures the product and price at submission; one reservation refers uniquely to that order item. These identities let a reviewer trace a customer order to its stock commitment and, later, to any return of the same units. The following stores form the relational model in `schema.sql`.

| Record group | Tables and cardinalities |
| --- | --- |
| Identity, governance, and audit | `users` supplies decision makers for `signup_requests`, editors for `settings`, and optional actors for `audit_log`. Each of these tables can contain multiple records referring to one user. |
| Catalog and inventory | `products` has at most one `stock_levels` row and many `stock_movements`. Each movement stores separate on-hand and reserved deltas and a reference to the business operation. |
| Customers and orders | Each customer and each submitting user can be associated with many `orders`. Each order owns multiple `order_items`. Each item refers to one product and can have one `reservations` row. |
| Shortages and retries | `unmet_demand` records a deficient product line and can reference a customer and agent without an order. The `idempotency_keys` primary key combines user and key; the row stores endpoint, request hash, status, and response. |
| Exceptions and fulfillment | An order can have at most one row each in `approvals`, `pick_lists`, and `dispatches`. One order can have several `returns`. Each of its `return_items` belongs to a return and points back to an original order item and product. |
| Issues and stretch intake | `feedback_cases` can link a customer, order, product, creator, and assignee. `intake_drafts` reserves links to the creating user and optional customer and order for the disabled intake module. |

**[INSERT CHART: Entity-Relationship Diagram (ERD) — Draw all tables in the record groups above with primary keys, foreign keys, and crow’s-foot cardinalities. Emphasize products–stock_levels, orders–order_items–reservations, optional approval/pick list/dispatch, and return_items–order_items. Label v_product_availability and v_sales_lines as derived views.]**

## III.3. Graphical User Interface

The SPA gives each staff member navigation appropriate to the current role. The browser identifies the next action through the order status, such as awaiting approval or ready to pack. The server independently enforces the permission behind that action. In a demonstration, retaining one order number across the Agent, Office, and Warehouse screens makes it possible to see whether the departments are working from the same record.

**Login.** Staff sign in with a username and password. A prospective user can select Get Started to request access. Administrative approval assigns the role. Pending requests do not grant access to a workspace.

**[INSERT CHART: GUI Screenshot (Login) — Capture the Alpen sign-in form, username and password labels, sign-in action, and Get Started access-request entry with credentials left blank.]**

**Sales agent.** The Order desk combines customer selection, product search, available quantities, order lines, and submission. My orders provides access to the agent’s own records. A submitted receipt can be printed or opened as an email draft.

**[INSERT CHART: GUI Screenshot (Agent) — Capture Order desk with a demonstration customer, a beverage SKU, selling unit, available quantity, order line, and total; include My orders in the role navigation.]**

**Office.** The Approval queue presents the order amount, reason for review, and decision actions. A held order remains available for later review. Office also has access to order entry, customer records, returns, and operational analytics.

**[INSERT CHART: GUI Screenshot (Office) — Capture a flagged order in Approval queue with its order number, amount, reason, and hold, approve, and reject actions.]**

**Warehouse.** The Fulfillment board presents work ready to pick and the subsequent packing and dispatch actions. The Returns desk records the reason and restock decision against a dispatched line. This separates a physical return from the decision to make the unit available again.

**[INSERT CHART: GUI Screenshot (Warehouse) — Capture the Fulfillment board with an approved order’s pick, packed, or dispatched state and the Returns desk entry in the role navigation.]**

**Manager.** The Command center combines period revenue, sales trends, product contribution, and Today’s Actions. A manager can inspect whether a reorder suggestion reflects a low balance, recent sales velocity, or requests that the distributor could not fill.

**[INSERT CHART: GUI Screenshot (Manager) — Capture Command center with period revenue, a sales or ABC chart, and Today’s Actions or Lost demand, keeping the reporting period visible.]**

**Administrator.** The Admin console presents access requests and users. Audit entries identify operations and their actors, which allows an administrator to investigate a decision while preserving the underlying order history.

**[INSERT CHART: GUI Screenshot (Admin) — Capture Admin console with a demonstration access request, its role assignment controls, and recent audit activity. Use demonstration identities and omit private account details.]**

Interface references: `public/index.html`, `public/css/app.css`, `public/js/app.js`, and the role acceptance scenarios in `docs/testing.md`.

# IV. SYSTEM INTEGRATION

**Integration overview.** A submitted order is the common reference across the staff workflows. The browser owns the user interaction, the API authenticates the actor and coordinates the operation, and the database commits the related records together. After a successful change, the application can notify authorized browsers through SSE. A dashboard obtains its figures by querying the committed records. This allows a warehouse clerk and a manager to use different interfaces while referring to the same physical transaction.

The repository’s demonstration uses 16 cases of Lager Beer 330ml, SKU `BEER-330`, priced at 125,000 centavos per case. With at least 16 cases available, the order totals exactly 2,000,000 centavos and reaches the default approval threshold. Holding it keeps all 16 cases reserved. Approving it permits picking. Dispatch after packing reduces both balances by 16. If one case is returned at its original price, the order contributes 15 net cases and PHP 18,750.00 to the dispatch period. Whether the returned case is fit for resale determines its effect on physical inventory. These figures are expected results for the stated example.

| Handoff in the demonstration | Contract and evidence |
| --- | --- |
| Agent → order and inventory services | `POST /api/orders` with a session and UUID. Capture the order number, numeric ID, total, approval reason, and reserved quantity. |
| Office → review and warehouse queue | `POST /api/approvals/:id/hold` with a note, followed by `POST /api/approvals/:id/approve`. The hold preserves the reservation and the approved order enters the fulfillment queue. |
| Warehouse → fulfillment and stock services | `POST /api/orders/:id/pick-list`, `POST /api/pick-lists/:id/pack`, and `POST /api/orders/:id/dispatch`. The order becomes fulfilled and each active reservation becomes consumed. |
| Warehouse or Office → returns | `POST /api/orders/:id/returns` with a UUID, original order-item ID, quantity, reason, and restock flag. The response identifies the returned and restocked quantities. |
| Manager → reports and live notifications | `GET /api/analytics/overview` and `GET /api/actions` read the resulting data. A signed-in browser subscribes to `GET /api/alerts/stream`. The audit record and the order ID provide an independent trace of the operations. |

## IV.1. Integration Support

Integration begins with a known schema, a disposable data set, and accounts representing all five roles. De Sagun reviews the service contracts, database adapter, and deployment settings. Collamar checks how the browser presents each result, including validation and permission errors. Bongolto compiles the approved descriptions and captured figures into the manuscript and presentation. Technical findings remain attributable to the developer who performed the check.

### IV.1.1. Resources and their Allocation

| Resource | Allocation and purpose | Cost basis |
| --- | --- | --- |
| Software and materials | Node.js 22.13.0 or newer locally, npm, Express, SQLite, the PostgreSQL adapter, browser, Chart.js, source repository, schema, migrations, seed script, API reference, and test guides. | [INSERT_VALUE: incremental software and materials cost in PHP] |
| Hosting and database | The Render blueprint specifies a free Node web service in Singapore, Node.js 24.23.0, branch `main`, build command `npm ci`, start command `npm start`, and health path `/api/health`. Supabase supplies PostgreSQL through its session pooler using verified TLS. | Render service plan is designated free. [INSERT_VALUE: Supabase plan and budgeted database or ancillary fees in PHP] |
| Equipment and facilities | A development workstation runs the local fixture. A different laptop is allocated to the fresh-checkout check on December 5. Browser profiles separate staff sessions; an internet connection enables the hosted demonstration. | [INSERT_VALUE: available equipment, assigned venue, and incremental connectivity or equipment cost in PHP] |
| Test environments | Disposable SQLite files isolate the two smoke suites. A separate staging service and database permit hosted verification without mixing test transactions with operational records. | [INSERT_VALUE: confirmed staging allocation and incremental cost in PHP] |
| Personnel | Three proponents. De Sagun covers backend verification and hosting, Collamar covers frontend integration and UI QA, and Bongolto prepares documentation. Personnel costs are estimated from the hours allocated to each role across the three project weeks. | [INSERT_VALUE: planned hours by role and week, with the approved rate or in-kind valuation] |
| Total integration estimate | The estimate comprises personnel, software and materials, equipment and connectivity, and incremental hosting or staging charges. Resources already provided in kind should be identified in the cost record. | [INSERT_VALUE: total approved integration estimate in PHP] |

The hosted release requires the initial database schema migration, then the account-access/profile-photo migration and product-image migration in filename order. Render receives the database connection and application secrets through its environment. The health route queries the users table before returning its status. A successful health response demonstrates an application-to-database read. A staged order and return are still needed to establish write, authorization, and notification behavior on the hosted service. The release configuration is documented in `render.yaml`, `docs/deployment.md`, `server/server.js`, and `supabase/migrations/`.

### IV.1.2. Training

Technical preparation addresses the people who integrate, verify, or maintain Alpen. The sessions below are a proposed handoff curriculum derived from the system’s actual interfaces and failure conditions. The titles describe the competency to be transferred. Formal instructor appointments, delivery dates, and costs require confirmation.

| Proposed technical session | Participant and completion exercise | Instructor and cost |
| --- | --- | --- |
| Transaction integrity and retry handling | Backend maintainer traces a valid order and a short-stock retry, then reconciles active reservations, movements, and the idempotency response. | [INSERT_VALUE: assigned backend instructor] · [INSERT_VALUE: session cost in PHP] |
| Browser integration and event delivery | Frontend maintainer follows one order across role sessions, observes a stock event in the browser, and checks validation and narrow-screen navigation. | [INSERT_VALUE: assigned frontend instructor] · [INSERT_VALUE: session cost in PHP] |
| Render release and database migration | Release maintainer identifies pending migrations, verifies the health response and protected route, and records the revision and staging evidence. | [INSERT_VALUE: assigned deployment instructor] · [INSERT_VALUE: session cost in PHP] |
| Configuration and documentation handoff | The documentation specialist compiles a developer-supplied change record, aligns diagram labels with the accepted design, and updates the presentation material. | [INSERT_VALUE: assigned documentation instructor] · [INSERT_VALUE: session cost in PHP] |

The proposed training schedule places transaction integrity and retry handling on November 25, after the order tests. Browser event delivery follows on December 2, release and migration training on December 3–4, and the documentation handoff on December 5. The training record requires [INSERT_VALUE: confirmed session dates, attendance, and completion records].

### IV.1.3. Testing

De Sagun leads backend unit checks, both HTTP smoke suites, database reconciliation, and release verification. Collamar leads end-to-end browser QA and verifies the five role-based interfaces at desktop and narrow widths. Bongolto compiles the developers’ test evidence for the manuscript. The automated runner, `npm test`, syntax-checks the application and seeds a separate temporary SQLite database for each suite. The individual commands `npm run smoke:m2` and `npm run smoke:m3` refer to test milestones. Each suite exercises several functional modules.

The dates in the matrix identify the first planned check for each unit. The December 2–4 regression window repeats these cases after the modules are connected. A failed reservation or dispatch reconciliation must be resolved before the team accepts hosted results.

| Unit and test data | Procedure and expected evidence | Responsible lead and planned window |
| --- | --- | --- |
| M1 · Five role accounts, an access request, and a second agent | Verify pending signup, approval, sign-in, deactivation, and restrictions. The second agent must not retrieve the first agent’s order. | De Sagun, backend; Collamar, browser. Nov. 23–24. |
| M2 · Seeded product with a known balance | Read the foreign-key setting, attempt an invalid balance, exercise receipt and adjustment, and compare balances with movement deltas. The database must reject reserved stock above on-hand stock. | De Sagun. Nov. 23–24. |
| M3 · In-stock order, short-stock request, and repeat UUID | Submit and replay both outcomes. Expect 201 for the accepted order and 409 for the shortage. Confirm a single resulting order or shortage record per deficient line. Check that changed content with the original key is rejected. | De Sagun, API; Collamar, Order desk. Nov. 24–25. |
| M4 · High-value and below-reorder fixtures | Submit the threshold example and a separate low-value order that crosses a product’s reorder level. Hold and approve one, reject another, and cancel an eligible order separately. Compare reservation totals before and after each decision. | De Sagun, state transitions; Collamar, Approval queue. Nov. 25–26. |
| M5 · Packed order and a dispatch with at least two returnable units | Verify that dispatch requires a packed pick list. After dispatch, record both return dispositions, replay an identical return, and try an excessive quantity. Verify the status, amount returned, and physical stock independently. | De Sagun, API and ledger; Collamar, Fulfillment board and Returns desk. Nov. 26–27. |
| M6 · Authorized test session | Request `GET /api/intake/drafts`. Expect 501 with `FEATURE_NOT_IMPLEMENTED` and no new draft or order. | De Sagun. Nov. 25. |
| M7 · Dispatched lines, returns, shortage fixture, and open SSE session | Reconcile net sales, inspect ABC and stock coverage, then compare a shortage with its recorded value. The automated event check publishes a fixture on the bus. The staging check uses a second role’s business action to verify the entire notification path. | De Sagun, calculations and stream; Collamar, dashboard updates. Nov. 30–Dec. 2. |
| Release · Fresh checkout and hosted staging accounts | Run the isolated suites, open the root and health routes, repeat the worked lifecycle on staging, and compare order, audit, stream, and reporting evidence. | De Sagun, host and API; Collamar, browser journey. Dec. 2–4 regression and staging; Dec. 5 final check. |

**Evidence status.** The repository’s readiness record reports a previous pass of both HTTP smoke suites, a browser walkthrough, and a disposable local PostgreSQL check. During manuscript preparation on December 4, the syntax check completed and the first SQLite fixture was seeded. The environment denied the loopback HTTP connection during the first suite, so this run produced no fresh passing result for either suite. The repository’s earlier verification and the current execution limit are recorded separately. Final hosted sign-off requires [INSERT_VALUE: staging revision, test date, tester, and observed outcome for the hosted order, return, and SSE checks].

### IV.1.4. Change Procedures and History

The roadmap uses feature branches and integration into `main`. A proposed change identifies the affected route, schema object, role, and order transition. De Sagun reviews the backend or migration impact and exercises relevant regression cases on a disposable database. Collamar checks the affected browser path and responsive layout. For a change requiring new columns or tables, the deployment guide places pending database migrations before the dependent application release. Bongolto incorporates the developer-supplied revision and result into the documentation and presentation record.

| Dated repository evidence | Change and affected integration point | Regression or release evidence to retain |
| --- | --- | --- |
| Nov. 26, 2026 · commit `5e92304` | The milestone record identifies completion of M1–M2 and synchronization of the folder layout. Access and stock form the foundation for later order operations. | Verify sign-in, role restrictions, foreign keys, and the stock constraint. |
| Dec. 3, 2026 · commits `fcba878` and `00d9f74` | Deployment work introduced Render and Supabase PostgreSQL and configured certificate verification for the database connection. | Verify migration order, certificate validation, and the application-to-database health read on staging. |
| Dec. 3, 2026 · commits `f8893e3` and `fae71da` | Administrative account creation and request throttling changed the access module’s behavior. | Check administrator-created accounts, denied permissions, and the rate-limited response. |
| Dec. 4, 2026 · migrations `20261204004449` and `20261204022416` | The first migration covers account requests and profile photos. The second adds product-image fields. | Check signup decisions, image type and persistence, and compatibility with existing rows. |
| Dec. 4, 2026 · commits `7ec5c08` and `5c2a5aa` | The history records deployment configuration for the main branch and subsequent patch-conflict resolution. | Record the actual deployed revision and recheck the full workflow after release. |

The entries above are traceable implementation changes. A commit subject alone does not establish that a particular test failure caused a change or that a hosted retest passed. The unit-test change register therefore retains [INSERT_VALUE: additional test-discovered issue IDs, dates, failing cases, corrective revisions, retest outcomes, and sign-off]. A complete entry allows the panel to follow a defect from first observation to its verified correction.

Technical evidence for this chapter is available in `docs/testing.md`, `docs/demo-script.md`, `scripts/test.js`, `scripts/smoke-milestone2.js`, `scripts/smoke-milestone3.js`, the database migrations, and the cited version-history entries.

# Master Visual & Chart Checklist

- [ ] **[INSERT CHART: SDLC Gantt Chart — Show three project weeks: November 16–21, November 23–28, and November 30–December 5, 2026. Plot the phase and sub-phase dates in Section II.2. Link stock design to reservation, approval to dispatch, and dispatch to analytics verification. Mark the design review on November 20, the local order walkthrough on November 27, and delivery and maintenance handoff on December 5.]**

- [ ] **[INSERT CHART: System Architecture Diagram — Place the five role-based browser workspaces above the Render-hosted Express service. Label JSON REST requests, signed session checks, M1–M7, the M2 stock service, the private Supabase PostgreSQL schema, the alternative local SQLite adapter, and the one-way SSE connection from the event bus to browsers. Mark M6 disabled.]**

- [ ] **[INSERT CHART: Context Diagram — Place Alpen at the center. Show Applicant sending an access request and receiving status; Agent exchanging customer details, order lines, availability, and receipt; Office exchanging order and exception decisions; Warehouse exchanging pick, pack, dispatch, and return records; Manager receiving indicators and issuing decisions; and Admin exchanging account, settings, and audit data.]**

- [ ] **[INSERT CHART: Level-0 Data Flow Diagram — Decompose Alpen into processes 1.0–5.0 and 7.0. Label flows to identity and audit, inventory, order and shortage, approval, and fulfillment stores. Route every balance change through 2.0. Show the shortage branch and the reporting outputs to staff. Annotate 6.0 as disabled.]**

- [ ] **[INSERT CHART: Fishbone Diagram — Use “promised stock exceeds fulfillable stock” as the effect. Label branches for reservation timing, sales-to-warehouse handoffs, physical versus available counts, stale records, submission retries, and the disposition of returned goods.]**

- [ ] **[INSERT CHART: Use Case Diagram — Show Applicant requesting access and five authenticated staff actors. Associate Agent and Office with order entry, Office/Manager/Admin with exception decisions, Warehouse/Admin with pick-pack-dispatch, Office/Warehouse/Admin with returns, Manager/Office/Admin with analytics, and Admin with account administration. Show conditional manual review and conditional restocking.]**

- [ ] **[INSERT CHART: Entity-Relationship Diagram (ERD) — Draw all tables in the record groups above with primary keys, foreign keys, and crow’s-foot cardinalities. Emphasize products–stock_levels, orders–order_items–reservations, optional approval/pick list/dispatch, and return_items–order_items. Label v_product_availability and v_sales_lines as derived views.]**

- [ ] **[INSERT CHART: GUI Screenshot (Login) — Capture the Alpen sign-in form, username and password labels, sign-in action, and Get Started access-request entry with credentials left blank.]**

- [ ] **[INSERT CHART: GUI Screenshot (Agent) — Capture Order desk with a demonstration customer, a beverage SKU, selling unit, available quantity, order line, and total; include My orders in the role navigation.]**

- [ ] **[INSERT CHART: GUI Screenshot (Office) — Capture a flagged order in Approval queue with its order number, amount, reason, and hold, approve, and reject actions.]**

- [ ] **[INSERT CHART: GUI Screenshot (Warehouse) — Capture the Fulfillment board with an approved order’s pick, packed, or dispatched state and the Returns desk entry in the role navigation.]**

- [ ] **[INSERT CHART: GUI Screenshot (Manager) — Capture Command center with period revenue, a sales or ABC chart, and Today’s Actions or Lost demand, keeping the reporting period visible.]**

- [ ] **[INSERT CHART: GUI Screenshot (Admin) — Capture Admin console with a demonstration access request, its role assignment controls, and recent audit activity. Use demonstration identities and omit private account details.]**
