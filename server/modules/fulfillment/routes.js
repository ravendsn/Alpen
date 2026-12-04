const express = require('express');
const env = require('../../config/env');
const { authenticate } = require('../../shared/middleware/authenticate');
const requireRole = require('../../shared/middleware/require-role');
const { requireIdempotencyKey } = require('../../shared/middleware/idempotency');
const { requireJsonBody, parsePagination, parseDateQuery, validationError } = require('../../shared/middleware/validate');
const { sendData, getPositiveId, requireText, requireInteger } = require('../../shared/http');
const { transaction } = require('../../db/connection');
const { recordAudit } = require('../../shared/audit/service');
const { publishStockChanged, publishOrderStatusChanged } = require('../../shared/events/publish');
const { claimIdempotency, replayIfAvailable, storeIdempotencyResponse } = require('../../shared/idempotency-store');
const stock = require('../product-inventory/stock/service');
const { getOrder, getOrderRecord } = require('../order-management/service');
const AppError = require('../../shared/errors/app-error');
const ERROR_CODES = require('../../shared/errors/error-codes');

const router = express.Router();
router.use(authenticate({ secret: env.sessionSecret }));

const FEEDBACK_TYPES = ['CUSTOMER_COMPLAINT', 'DAMAGED_GOODS', 'WRONG_ITEM', 'STOCK_DISCREPANCY', 'OTHER'];
const FEEDBACK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const FEEDBACK_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

async function feedbackRecord(db, id) {
  const row = await db.prepare(`SELECT f.*, c.name AS customer_name, o.order_no, p.name AS product_name,
      creator.full_name AS creator_name, assignee.full_name AS assignee_name
    FROM feedback_cases f
    LEFT JOIN customers c ON c.id = f.customer_id
    LEFT JOIN orders o ON o.id = f.order_id
    LEFT JOIN products p ON p.id = f.product_id
    JOIN users creator ON creator.id = f.created_by
    LEFT JOIN users assignee ON assignee.id = f.assigned_to
    WHERE f.id = ?`).get(id);
  if (!row) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Feedback case not found');
  return row;
}

router.get('/feedback-cases', requireRole('OFFICE', 'WAREHOUSE', 'MANAGER', 'ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const where = [];
    const params = [];
    if (req.query.status !== undefined) {
      const statuses = [...new Set(String(req.query.status).split(',').map((status) => status.trim().toUpperCase()))];
      if (!statuses.length || statuses.some((status) => !FEEDBACK_STATUSES.includes(status))) throw validationError([{ field: 'status', message: 'invalid feedback status' }]);
      where.push(`f.status IN (${statuses.map(() => '?').join(', ')})`); params.push(...statuses);
    }
    if (req.query.priority) {
      if (!FEEDBACK_PRIORITIES.includes(String(req.query.priority))) throw validationError([{ field: 'priority', message: 'invalid feedback priority' }]);
      where.push('f.priority = ?'); params.push(String(req.query.priority));
    }
    if (req.query.q) {
      const query = `%${String(req.query.q).trim()}%`;
      where.push('(LOWER(f.description) LIKE LOWER(?) OR LOWER(c.name) LIKE LOWER(?) OR LOWER(o.order_no) LIKE LOWER(?) OR LOWER(p.name) LIKE LOWER(?))');
      params.push(query, query, query, query);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = (await req.db.prepare(`SELECT COUNT(*) AS total FROM feedback_cases f
      LEFT JOIN customers c ON c.id = f.customer_id LEFT JOIN orders o ON o.id = f.order_id
      LEFT JOIN products p ON p.id = f.product_id ${clause}`).get(...params)).total;
    const rows = await req.db.prepare(`SELECT f.*, c.name AS customer_name, o.order_no, p.name AS product_name,
        creator.full_name AS creator_name, assignee.full_name AS assignee_name
      FROM feedback_cases f
      LEFT JOIN customers c ON c.id = f.customer_id
      LEFT JOIN orders o ON o.id = f.order_id
      LEFT JOIN products p ON p.id = f.product_id
      JOIN users creator ON creator.id = f.created_by
      LEFT JOIN users assignee ON assignee.id = f.assigned_to
      ${clause}
      ORDER BY CASE f.priority WHEN 'URGENT' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'MEDIUM' THEN 3 ELSE 4 END, f.created_at DESC
      LIMIT ? OFFSET ?`).all(...params, limit, offset);
    return sendData(res, rows, 200, { page, limit, total });
  } catch (error) { return next(error); }
});

router.post('/feedback-cases', requireRole('OFFICE', 'WAREHOUSE', 'MANAGER', 'ADMIN'), requireJsonBody, async (req, res, next) => {
  try {
    const description = requireText(req.body?.description, 'description', { max: 1000 });
    const caseType = String(req.body?.case_type || 'CUSTOMER_COMPLAINT').toUpperCase();
    const priority = String(req.body?.priority || 'MEDIUM').toUpperCase();
    if (!FEEDBACK_TYPES.includes(caseType)) throw validationError([{ field: 'case_type', message: 'invalid feedback type' }]);
    if (!FEEDBACK_PRIORITIES.includes(priority)) throw validationError([{ field: 'priority', message: 'invalid feedback priority' }]);
    const customerId = req.body?.customer_id ? getPositiveId(req.body.customer_id, 'customer_id') : null;
    const orderId = req.body?.order_id ? getPositiveId(req.body.order_id, 'order_id') : null;
    const productId = req.body?.product_id ? getPositiveId(req.body.product_id, 'product_id') : null;
    const assignedTo = req.body?.assigned_to ? getPositiveId(req.body.assigned_to, 'assigned_to') : null;
    const result = await req.db.prepare(`INSERT INTO feedback_cases
      (customer_id, order_id, product_id, created_by, assigned_to, case_type, priority, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`).get(customerId, orderId, productId, req.user.id, assignedTo, caseType, priority, description);
    const record = await feedbackRecord(req.db, Number(result.id));
    await recordAudit(req.db, { actorUserId: req.user.id, action: 'FEEDBACK_CASE_CREATED', entityType: 'FEEDBACK_CASE', entityId: record.id, after: record });
    return sendData(res, record, 201);
  } catch (error) { return next(error); }
});

router.patch('/feedback-cases/:id', requireRole('OFFICE', 'WAREHOUSE', 'MANAGER', 'ADMIN'), requireJsonBody, async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    const before = await feedbackRecord(req.db, id);
    const fields = [];
    const params = [];
    if (req.body.status !== undefined) {
      const status = String(req.body.status).toUpperCase();
      if (!FEEDBACK_STATUSES.includes(status)) throw validationError([{ field: 'status', message: 'invalid feedback status' }]);
      fields.push('status = ?'); params.push(status);
      if (['RESOLVED', 'CLOSED'].includes(status)) fields.push("resolved_at = CAST(CURRENT_TIMESTAMP AS TEXT)");
    }
    if (req.body.resolution !== undefined) { fields.push('resolution = ?'); params.push(req.body.resolution === null ? null : requireText(req.body.resolution, 'resolution', { max: 1000 })); }
    if (req.body.assigned_to !== undefined) { fields.push('assigned_to = ?'); params.push(req.body.assigned_to === null ? null : getPositiveId(req.body.assigned_to, 'assigned_to')); }
    if (!fields.length) throw validationError([{ field: 'body', message: 'must include status, resolution, or assigned_to' }]);
    fields.push("updated_at = CAST(CURRENT_TIMESTAMP AS TEXT)");
    params.push(id);
    await req.db.prepare(`UPDATE feedback_cases SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    const after = await feedbackRecord(req.db, id);
    await recordAudit(req.db, { actorUserId: req.user.id, action: 'FEEDBACK_CASE_UPDATED', entityType: 'FEEDBACK_CASE', entityId: id, before, after });
    return sendData(res, after);
  } catch (error) { return next(error); }
});

async function pickList(db, id) {
  const row = await db.prepare(`SELECT pl.*, o.order_no, o.status AS order_status, c.name AS customer_name
    FROM pick_lists pl JOIN orders o ON o.id = pl.order_id JOIN customers c ON c.id = o.customer_id
    WHERE pl.id = ?`).get(id);
  if (!row) return null;
  const items = await db.prepare(`SELECT oi.id AS order_item_id, oi.product_id, p.sku, p.name, p.unit, oi.qty, oi.unit_price_cents
    FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ? ORDER BY oi.id`).all(row.order_id);
  return { id: row.id, order_id: row.order_id, order_no: row.order_no, customer_name: row.customer_name, order_status: row.order_status, status: row.status, generated_by: row.generated_by, generated_at: row.generated_at, packed_by: row.packed_by, packed_at: row.packed_at, items };
}

router.post('/orders/:id/pick-list', requireRole('WAREHOUSE', 'ADMIN'), async (req, res, next) => {
  try {
    const orderId = getPositiveId(req.params.id);
    const result = await transaction(req.db, async (db) => {
      const order = await getOrderRecord(db, orderId);
      if (!order) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Order not found');
      if (order.status !== 'APPROVED') throw new AppError(409, ERROR_CODES.INVALID_TRANSITION, 'Only approved orders can receive a pick list');
      const timestamp = new Date().toISOString();
      const inserted = await db.prepare(`INSERT INTO pick_lists (order_id, status, generated_by, generated_at)
        VALUES (?, 'GENERATED', ?, ?) RETURNING id`).get(orderId, req.user.id, timestamp);
      await db.prepare("UPDATE orders SET status = 'PICKING', updated_at = ? WHERE id = ?").run(timestamp, orderId);
      await recordAudit(db, { actorUserId: req.user.id, action: 'PICK_LIST_GENERATED', entityType: 'ORDER', entityId: orderId, after: { status: 'PICKING', pick_list_id: inserted.id }, createdAt: timestamp });
      return await pickList(db, Number(inserted.id));
    });
    await publishOrderStatusChanged(req.eventBus, req.db, orderId);
    return sendData(res, result, 201);
  } catch (error) { return next(error); }
});

router.get('/pick-lists', requireRole('WAREHOUSE', 'OFFICE', 'MANAGER', 'ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = req.query.status;
    if (status !== undefined && !['GENERATED', 'PACKED', 'DISPATCHED'].includes(status)) throw validationError([{ field: 'status', message: 'invalid pick-list status' }]);
    const params = status ? [status] : [];
    const clause = status ? "WHERE pl.status = ?" : '';
    const total = (await req.db.prepare(`SELECT COUNT(*) AS total FROM pick_lists pl ${clause}`).get(...params)).total;
    const rows = await req.db.prepare(`SELECT pl.id, pl.order_id, o.order_no, c.name AS customer_name,
      pl.status, pl.generated_by, pl.generated_at, pl.packed_by, pl.packed_at
      FROM pick_lists pl JOIN orders o ON o.id = pl.order_id JOIN customers c ON c.id = o.customer_id
      ${clause} ORDER BY pl.generated_at DESC, pl.id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
    return sendData(res, rows, 200, { page, limit, total });
  } catch (error) { return next(error); }
});

router.get('/pick-lists/:id', requireRole('WAREHOUSE', 'OFFICE', 'MANAGER', 'ADMIN'), async (req, res, next) => {
  try {
    const result = await pickList(req.db, getPositiveId(req.params.id));
    if (!result) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Pick list not found');
    return sendData(res, result);
  } catch (error) { return next(error); }
});

router.post('/pick-lists/:id/pack', requireRole('WAREHOUSE', 'ADMIN'), async (req, res, next) => {
  try {
    const pickListId = getPositiveId(req.params.id);
    const result = await transaction(req.db, async (db) => {
      const list = await db.prepare('SELECT * FROM pick_lists WHERE id = ?').get(pickListId);
      if (!list) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Pick list not found');
      if (list.status !== 'GENERATED') throw new AppError(409, ERROR_CODES.INVALID_TRANSITION, 'Pick list is not awaiting packing');
      const timestamp = new Date().toISOString();
      await db.prepare("UPDATE pick_lists SET status = 'PACKED', packed_by = ?, packed_at = ? WHERE id = ?").run(req.user.id, timestamp, pickListId);
      await recordAudit(db, { actorUserId: req.user.id, action: 'PICK_LIST_PACKED', entityType: 'PICK_LIST', entityId: pickListId, after: { status: 'PACKED' }, createdAt: timestamp });
      return await pickList(db, pickListId);
    });
    return sendData(res, result);
  } catch (error) { return next(error); }
});

router.post('/orders/:id/dispatch', requireRole('WAREHOUSE', 'ADMIN'), async (req, res, next) => {
  try {
    const orderId = getPositiveId(req.params.id);
    const remarks = req.body?.remarks === undefined ? null : requireText(req.body.remarks, 'remarks', { max: 500 });
    const result = await transaction(req.db, async (db) => {
      const order = await getOrderRecord(db, orderId);
      if (!order) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Order not found');
      if (order.status !== 'PICKING') throw new AppError(409, ERROR_CODES.INVALID_TRANSITION, 'Only picking orders can be dispatched');
      const list = await db.prepare("SELECT * FROM pick_lists WHERE order_id = ? AND status = 'PACKED'").get(orderId);
      if (!list) throw new AppError(409, ERROR_CODES.INVALID_TRANSITION, 'Order must have a packed pick list before dispatch');
      const timestamp = new Date().toISOString();
      await stock.consumeOrderReservations(db, { orderId, actorUserId: req.user.id });
      const dispatch = await db.prepare('INSERT INTO dispatches (order_id, dispatched_by, dispatched_at, remarks) VALUES (?, ?, ?, ?) RETURNING id').get(orderId, req.user.id, timestamp, remarks);
      await db.prepare("UPDATE pick_lists SET status = 'DISPATCHED' WHERE id = ?").run(list.id);
      await db.prepare("UPDATE orders SET status = 'FULFILLED', dispatched_at = ?, updated_at = ? WHERE id = ?").run(timestamp, timestamp, orderId);
      await recordAudit(db, { actorUserId: req.user.id, action: 'ORDER_DISPATCHED', entityType: 'ORDER', entityId: orderId, after: { status: 'FULFILLED', dispatch_id: dispatch.id }, createdAt: timestamp });
      return await getOrder(db, orderId);
    });
    await publishOrderStatusChanged(req.eventBus, req.db, orderId);
    for (const item of result.items) await publishStockChanged(req.eventBus, req.db, item.product_id);
    return sendData(res, result);
  } catch (error) { return next(error); }
});

const RETURN_REASONS = ['DAMAGED', 'EXPIRED', 'WRONG_ITEM', 'CUSTOMER_REFUSED', 'OVERDELIVERED', 'OTHER'];

router.post('/orders/:id/returns', requireRole('OFFICE', 'WAREHOUSE', 'ADMIN'), requireJsonBody, requireIdempotencyKey, async (req, res, next) => {
  try {
    const orderId = getPositiveId(req.params.id);
    const endpoint = `/api/orders/${orderId}/returns`;
    if (!Array.isArray(req.body?.items) || !req.body.items.length) throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Request validation failed', [{ field: 'items', message: 'must contain at least one line' }]);
    const note = req.body.note === undefined ? null : requireText(req.body.note, 'note', { max: 500 });
    const result = await transaction(req.db, async (db) => {
      const claimed = await claimIdempotency(db, { userId: req.user.id, key: req.idempotency.key, endpoint, requestHash: req.idempotency.requestHash });
      if (claimed.response_status !== null) return { replay: claimed };
      const order = await getOrderRecord(db, orderId);
      if (!order) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Order not found');
      if (!['FULFILLED', 'PARTIALLY_RETURNED'].includes(order.status)) throw new AppError(409, ERROR_CODES.INVALID_TRANSITION, 'Only fulfilled orders can receive returns');
      const seen = new Set();
      const lines = [];
      for (let index = 0; index < req.body.items.length; index += 1) {
        const item = req.body.items[index];
        if (!Number.isInteger(item?.order_item_id) || item.order_item_id < 1) throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Request validation failed', [{ field: `items[${index}].order_item_id`, message: 'must be a positive integer' }]);
        if (seen.has(item.order_item_id)) throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Request validation failed', [{ field: `items[${index}].order_item_id`, message: 'cannot be repeated' }]);
        seen.add(item.order_item_id);
        const qty = requireInteger(item.qty, `items[${index}].qty`, { min: 1 });
        if (!RETURN_REASONS.includes(item.reason_code)) throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Request validation failed', [{ field: `items[${index}].reason_code`, message: 'invalid return reason' }]);
        if (typeof item.is_restockable !== 'boolean') throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Request validation failed', [{ field: `items[${index}].is_restockable`, message: 'must be boolean' }]);
        const orderItem = await db.prepare(`SELECT oi.id, oi.product_id, oi.qty AS dispatched_qty
          FROM order_items oi WHERE oi.id = ? AND oi.order_id = ?`).get(item.order_item_id, orderId);
        if (!orderItem) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Order item not found');
        const returned = (await db.prepare(`SELECT COALESCE(SUM(ri.qty), 0) AS qty FROM return_items ri
          JOIN returns r ON r.id = ri.return_id WHERE r.order_id = ? AND ri.order_item_id = ?`).get(orderId, item.order_item_id)).qty;
        if (returned + qty > orderItem.dispatched_qty) throw new AppError(422, ERROR_CODES.RETURN_QTY_EXCEEDED, 'Return quantity exceeds dispatched quantity');
        lines.push({ ...item, ...orderItem, qty });
      }
      const timestamp = new Date().toISOString();
      const returnResult = await db.prepare('INSERT INTO returns (order_id, recorded_by, recorded_at, note) VALUES (?, ?, ?, ?) RETURNING id').get(orderId, req.user.id, timestamp, note);
      const returnId = Number(returnResult.id);
      const insertItem = db.prepare('INSERT INTO return_items (return_id, order_item_id, product_id, qty, reason_code, is_restockable) VALUES (?, ?, ?, ?, ?, ?)');
      for (const line of lines) {
        await insertItem.run(returnId, line.order_item_id, line.product_id, line.qty, line.reason_code, line.is_restockable ? 1 : 0);
        if (line.is_restockable) await stock.restockReturnLine(db, { productId: line.product_id, qty: line.qty, returnId, actorUserId: req.user.id });
      }
      const totals = await db.prepare(`SELECT COALESCE(SUM(oi.qty), 0) AS ordered_qty,
          COALESCE((SELECT SUM(ri.qty) FROM return_items ri JOIN returns r ON r.id = ri.return_id WHERE r.order_id = ?), 0) AS returned_qty
        FROM order_items oi WHERE oi.order_id = ?`).get(orderId, orderId);
      const status = totals.returned_qty >= totals.ordered_qty ? 'RETURNED' : 'PARTIALLY_RETURNED';
      await db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, timestamp, orderId);
      await recordAudit(db, { actorUserId: req.user.id, action: 'RETURN_RECORDED', entityType: 'RETURN', entityId: returnId, after: { order_id: orderId, status }, createdAt: timestamp });
      const body = { data: { id: returnId, order_id: orderId, order_status: status, restocked_units: lines.filter((line) => line.is_restockable).reduce((sum, line) => sum + line.qty, 0), not_restocked_units: lines.filter((line) => !line.is_restockable).reduce((sum, line) => sum + line.qty, 0), recorded_at: timestamp } };
      await storeIdempotencyResponse(db, { userId: req.user.id, key: req.idempotency.key, endpoint, status: 201, body });
      return { status: 201, body };
    });
    if (replayIfAvailable(result.replay, res)) return undefined;
    await publishOrderStatusChanged(req.eventBus, req.db, orderId);
    for (const item of req.body.items.filter((line) => line.is_restockable)) {
      const orderItem = await req.db.prepare('SELECT product_id FROM order_items WHERE id = ? AND order_id = ?').get(item.order_item_id, orderId);
      if (orderItem) await publishStockChanged(req.eventBus, req.db, orderItem.product_id);
    }
    return res.status(result.status).json(result.body);
  } catch (error) { return next(error); }
});

router.get('/returns', requireRole('OFFICE', 'WAREHOUSE', 'MANAGER', 'ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const where = [];
    const params = [];
    if (req.query.order_id !== undefined) { where.push('r.order_id = ?'); params.push(getPositiveId(req.query.order_id, 'order_id')); }
    const from = parseDateQuery(req.query.from, 'from');
    const to = parseDateQuery(req.query.to, 'to');
    if (from) { where.push('r.recorded_at >= ?'); params.push(`${from}T00:00:00.000Z`); }
    if (to) { where.push('r.recorded_at < ?'); params.push(`${to}T23:59:59.999Z`); }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = (await req.db.prepare(`SELECT COUNT(*) AS total FROM returns r ${clause}`).get(...params)).total;
    const rows = await req.db.prepare(`SELECT r.id, r.order_id, o.order_no, r.recorded_by, r.recorded_at, r.note
      FROM returns r JOIN orders o ON o.id = r.order_id ${clause}
      ORDER BY r.recorded_at DESC, r.id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
    return sendData(res, rows, 200, { page, limit, total });
  } catch (error) { return next(error); }
});

router.get('/returns/:id', requireRole('OFFICE', 'WAREHOUSE', 'MANAGER', 'ADMIN'), async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    const row = await req.db.prepare('SELECT r.*, o.order_no FROM returns r JOIN orders o ON o.id = r.order_id WHERE r.id = ?').get(id);
    if (!row) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Return not found');
    const items = (await req.db.prepare('SELECT * FROM return_items WHERE return_id = ? ORDER BY id').all(id)).map((item) => ({ ...item, is_restockable: Boolean(item.is_restockable) }));
    return sendData(res, { ...row, items });
  } catch (error) { return next(error); }
});

module.exports = router;
