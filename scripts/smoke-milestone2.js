const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createApp } = require('../server/app');

let activeApp;
let activeServer;

async function main() {
  const app = createApp();
  activeApp = app;
  assert.equal((await app.locals.db.prepare('PRAGMA foreign_keys').get()).foreign_keys, 1);
  await assert.rejects(
    app.locals.db.prepare('UPDATE stock_levels SET reserved = on_hand + 1 WHERE product_id = 1').run(),
    /CHECK constraint failed/,
  );
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  activeServer = server;
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  async function request(path, { method = 'GET', body, cookie, headers: extraHeaders = {} } = {}) {
    const headers = { ...extraHeaders };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (cookie) headers.cookie = cookie;
    const response = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await response.text();
    return {
      status: response.status,
      replayed: response.headers.get('idempotency-replayed'),
      cookie: response.headers.get('set-cookie')?.split(';')[0],
      body: text ? JSON.parse(text) : null,
    };
  }

  async function login(username, password) {
    const response = await request('/api/auth/login', { method: 'POST', body: { username, password } });
    assert.equal(response.status, 200);
    assert.ok(response.cookie);
    return response.cookie;
  }

  const signup = await request('/api/auth/signup', {
    method: 'POST',
    body: { username: 'signup.smoke', full_name: 'Signup Smoke', password: 'signup1234' },
  });
  assert.equal(signup.status, 201);
  assert.equal(signup.cookie, undefined);
  assert.deepEqual(signup.body.data, { status: 'PENDING', message: 'Pending approval' });
  assert.equal('role' in signup.body.data, false);
  assert.equal(await app.locals.db.prepare('SELECT id FROM users WHERE username = ?').get('signup.smoke'), undefined);
  assert.equal((await app.locals.db.prepare('SELECT status FROM signup_requests WHERE username = ?').get('signup.smoke')).status, 'PENDING');
  const pendingLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'signup.smoke', password: 'signup1234' },
  });
  assert.equal(pendingLogin.status, 403);
  assert.equal(pendingLogin.body.error.code, 'SIGNUP_PENDING');
  const duplicateSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: { username: 'signup.smoke', full_name: 'Duplicate Signup', password: 'signup1234' },
  });
  assert.equal(duplicateSignup.status, 409);
  const invalidSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: { username: 'short.password', full_name: 'Short Password', password: 'short' },
  });
  assert.equal(invalidSignup.status, 400);

  const agentCookie = await login('agent1', 'agent1234');
  const agentIdentity = await request('/api/auth/me', { cookie: agentCookie });
  assert.equal(agentIdentity.status, 200);
  const agentOrdersBeforeSubmit = await request('/api/orders?limit=100', { cookie: agentCookie });
  assert.equal(agentOrdersBeforeSubmit.status, 200);
  assert.ok(agentOrdersBeforeSubmit.body.data.every((order) => order.agent_id === agentIdentity.body.data.id));

  const products = await request('/api/products', { cookie: agentCookie });
  assert.equal(products.status, 200);
  const simpleProduct = products.body.data.find((product) => product.available > product.reorder_level + 5);
  const expensiveProduct = products.body.data.find((product) => product.unit_price_cents > 100000 && product.available > 25);
  assert.ok(simpleProduct && expensiveProduct);
  const customers = await request('/api/customers?limit=100', { cookie: agentCookie });
  assert.equal(customers.status, 200);
  let customerWithoutEmail = customers.body.data.find((customer) => !customer.email);
  let temporaryCustomerId = null;
  if (!customerWithoutEmail) {
    const inserted = await app.locals.db.prepare('INSERT INTO customers (name, email) VALUES (?, NULL) RETURNING id').get('Missing email smoke fixture');
    temporaryCustomerId = inserted.id;
    customerWithoutEmail = { id: temporaryCustomerId };
  }
  try {
    const unavailableCustomerOrder = await request('/api/orders', {
      method: 'POST',
      body: { customer_id: customerWithoutEmail.id, items: [{ product_id: simpleProduct.id, qty: 1 }] },
      cookie: agentCookie,
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
    assert.equal(unavailableCustomerOrder.status, 422);
    assert.match(unavailableCustomerOrder.body.error.message, /email/i);
  } finally {
    if (temporaryCustomerId) await app.locals.db.prepare('DELETE FROM customers WHERE id = ?').run(temporaryCustomerId);
  }

  const simpleBody = { customer_id: 1, items: [{ product_id: simpleProduct.id, qty: 1 }] };
  const simpleKey = crypto.randomUUID();
  const submitted = await request('/api/orders', { method: 'POST', body: simpleBody, cookie: agentCookie, headers: { 'Idempotency-Key': simpleKey } });
  assert.equal(submitted.status, 201);
  assert.equal(submitted.body.data.status, 'APPROVED');
  const secondAgentCookie = await login('agent2', 'agent1234');
  const secondAgentOrders = await request('/api/orders?limit=100', { cookie: secondAgentCookie });
  assert.equal(secondAgentOrders.status, 200);
  assert.ok(secondAgentOrders.body.data.every((order) => order.id !== submitted.body.data.id));
  const otherAgentOrder = await request(`/api/orders/${submitted.body.data.id}`, { cookie: secondAgentCookie });
  assert.equal(otherAgentOrder.status, 404);
  const crossAgentFilter = await request(`/api/orders?agent_id=${agentIdentity.body.data.id}`, { cookie: secondAgentCookie });
  assert.equal(crossAgentFilter.status, 404);
  const agentApprovals = await request('/api/approvals', { cookie: agentCookie });
  assert.equal(agentApprovals.status, 403);
  const agentUsers = await request('/api/users', { cookie: agentCookie });
  assert.equal(agentUsers.status, 403);
  const replay = await request('/api/orders', { method: 'POST', body: simpleBody, cookie: agentCookie, headers: { 'Idempotency-Key': simpleKey } });
  assert.equal(replay.status, 201);
  assert.equal(replay.replayed, 'true');

  const approvalQty = Math.ceil(2_000_000 / expensiveProduct.unit_price_cents) + 1;
  const approvalBody = { customer_id: 1, items: [{ product_id: expensiveProduct.id, qty: approvalQty }] };
  const approvalSubmit = await request('/api/orders', { method: 'POST', body: approvalBody, cookie: agentCookie, headers: { 'Idempotency-Key': crypto.randomUUID() } });
  assert.equal(approvalSubmit.status, 201);
  assert.equal(approvalSubmit.body.data.status, 'PENDING_APPROVAL');
  const approvalId = approvalSubmit.body.data.approval.approval_id;

  const officeCookie = await login('office1', 'office1234');
  const approvals = await request('/api/approvals', { cookie: officeCookie });
  assert.equal(approvals.status, 200);
  const officeStockWrite = await request('/api/stock/adjust', { method: 'POST', cookie: officeCookie });
  assert.equal(officeStockWrite.status, 403);
  const productImage = `data:image/png;base64,${Buffer.from('89504e470d0a1a0a00000000', 'hex').toString('base64')}`;
  const incompleteProduct = await request('/api/products', {
    method: 'POST',
    body: { sku: `SMOKE-${crypto.randomUUID()}`, name: 'Image Required Smoke', unit: 'CASE', unit_price_cents: 100 },
    cookie: officeCookie,
  });
  assert.equal(incompleteProduct.status, 400);
  const agentProductCreate = await request('/api/products', {
    method: 'POST',
    body: { sku: `SMOKE-${crypto.randomUUID()}`, name: 'Forbidden Smoke', unit: 'CASE', unit_price_cents: 100, image_data_url: productImage },
    cookie: agentCookie,
  });
  assert.equal(agentProductCreate.status, 403);
  const officeInitialStock = await request('/api/products', {
    method: 'POST',
    body: {
      sku: `SMOKE-${crypto.randomUUID()}`,
      name: 'Office Stock Guard Smoke',
      unit: 'CASE',
      unit_price_cents: 100,
      initial_on_hand: 1,
      image_data_url: productImage,
    },
    cookie: officeCookie,
  });
  assert.equal(officeInitialStock.status, 403);
  const extendedCategory = 'Multi-company catalog category '.repeat(4).trim();
  const officeProductCreate = await request('/api/products', {
    method: 'POST',
    body: {
      sku: `SMOKE-${crypto.randomUUID()}`,
      name: 'Photo Product Smoke',
      category: extendedCategory,
      unit: 'Crate',
      unit_price_cents: 100,
      image_data_url: productImage,
    },
    cookie: officeCookie,
  });
  assert.equal(officeProductCreate.status, 201);
  assert.equal(officeProductCreate.body.data.has_image, true);
  assert.equal(officeProductCreate.body.data.category, extendedCategory);
  assert.equal(officeProductCreate.body.data.unit, 'Crate');
  const productImageResponse = await fetch(`${baseUrl}/api/products/${officeProductCreate.body.data.id}/image`, {
    headers: { cookie: officeCookie },
  });
  assert.equal(productImageResponse.status, 200);
  assert.equal(productImageResponse.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await productImageResponse.arrayBuffer()), Buffer.from('89504e470d0a1a0a00000000', 'hex'));
  const archivedProduct = await request(`/api/products/${officeProductCreate.body.data.id}`, {
    method: 'PATCH',
    body: { is_active: false },
    cookie: officeCookie,
  });
  assert.equal(archivedProduct.status, 200);
  assert.equal(archivedProduct.body.data.is_active, false);
  assert.ok(await app.locals.db.prepare('SELECT id FROM products WHERE id = ?').get(officeProductCreate.body.data.id));
  const officeProductEdit = await request(`/api/products/${officeProductCreate.body.data.id}`, {
    method: 'PATCH',
    body: { unit: 'Pallet', unit_price_cents: 500 },
    cookie: officeCookie,
  });
  assert.equal(officeProductEdit.status, 403);
  const restoredProduct = await request(`/api/products/${officeProductCreate.body.data.id}`, {
    method: 'PATCH',
    body: { is_active: true },
    cookie: officeCookie,
  });
  assert.equal(restoredProduct.status, 200);
  assert.equal(restoredProduct.body.data.is_active, true);
  const officeReturns = await request('/api/returns', { cookie: officeCookie });
  assert.equal(officeReturns.status, 200);
  assert.ok(approvals.body.data.some((approval) => approval.id === approvalId));
  const readReserved = () => app.locals.db.prepare('SELECT reserved FROM stock_levels WHERE product_id = ?').get(expensiveProduct.id);
  const reservationBeforeHold = await readReserved();
  const held = await request(`/api/approvals/${approvalId}/hold`, { method: 'POST', body: { note: 'Verify availability' }, cookie: officeCookie });
  assert.equal(held.status, 200);
  assert.equal(held.body.data.status, 'ON_HOLD');
  assert.deepEqual(await readReserved(), reservationBeforeHold);
  const openApprovals = await request('/api/approvals?status=ON_HOLD', { cookie: officeCookie });
  assert.ok(openApprovals.body.data.some((approval) => approval.id === approvalId));
  const approved = await request(`/api/approvals/${approvalId}/approve`, { method: 'POST', body: {}, cookie: officeCookie });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.data.status, 'APPROVED');

  const warehouseCookie = await login('warehouse1', 'warehouse1234');
  const warehouseApprovals = await request('/api/approvals', { cookie: warehouseCookie });
  assert.equal(warehouseApprovals.status, 403);
  const approvedQueue = await request('/api/orders?status=APPROVED&limit=100', { cookie: warehouseCookie });
  assert.equal(approvedQueue.status, 200);
  assert.ok(approvedQueue.body.data.some((order) => order.id === approved.body.data.id));
  const warehouseOrderSubmit = await request('/api/orders', { method: 'POST', cookie: warehouseCookie });
  assert.equal(warehouseOrderSubmit.status, 403);
  const warehouseOrderCancel = await request(`/api/orders/${submitted.body.data.id}/cancel`, { method: 'POST', cookie: warehouseCookie });
  assert.equal(warehouseOrderCancel.status, 403);
  const pick = await request(`/api/orders/${approved.body.data.id}/pick-list`, { method: 'POST', cookie: warehouseCookie });
  assert.equal(pick.status, 201);
  const packed = await request(`/api/pick-lists/${pick.body.data.id}/pack`, { method: 'POST', cookie: warehouseCookie });
  assert.equal(packed.status, 200);
  const dispatched = await request(`/api/orders/${approved.body.data.id}/dispatch`, { method: 'POST', cookie: warehouseCookie });
  assert.equal(dispatched.status, 200);
  assert.equal(dispatched.body.data.status, 'FULFILLED');

  const returnItem = dispatched.body.data.items[0];
  const returnBody = { note: 'Smoke-test return', items: [{ order_item_id: returnItem.id, qty: 1, reason_code: 'CUSTOMER_REFUSED', is_restockable: true }] };
  const returnKey = crypto.randomUUID();
  const recordedReturn = await request(`/api/orders/${approved.body.data.id}/returns`, { method: 'POST', body: returnBody, cookie: warehouseCookie, headers: { 'Idempotency-Key': returnKey } });
  assert.equal(recordedReturn.status, 201);
  const returnReplay = await request(`/api/orders/${approved.body.data.id}/returns`, { method: 'POST', body: returnBody, cookie: warehouseCookie, headers: { 'Idempotency-Key': returnKey } });
  assert.equal(returnReplay.status, 201);
  assert.equal(returnReplay.replayed, 'true');
  const wrongReturnEndpoint = await request('/api/orders/999999/returns', { method: 'POST', body: returnBody, cookie: warehouseCookie, headers: { 'Idempotency-Key': returnKey } });
  assert.equal(wrongReturnEndpoint.status, 422);
  assert.equal(wrongReturnEndpoint.body.error.code, 'IDEMPOTENCY_KEY_REUSED');

  const managerCookie = await login('manager1', 'manager1234');
  const managerAnalytics = await request('/api/analytics/overview', { cookie: managerCookie });
  assert.equal(managerAnalytics.status, 200);
  const managerStockWrite = await request('/api/stock/adjust', { method: 'POST', cookie: managerCookie });
  assert.equal(managerStockWrite.status, 403);
  const managerApprovals = await request('/api/approvals', { cookie: managerCookie });
  assert.equal(managerApprovals.status, 200);
  const adminCookie = await login('admin1', 'admin1234');
  const photoUserId = agentIdentity.body.data.id;
  const savedProfilePhoto = await app.locals.db.prepare('SELECT profile_photo_data, profile_photo_mime FROM users WHERE id = ?').get(photoUserId);
  const pngDataUrl = `data:image/png;base64,${Buffer.from('89504e470d0a1a0a00000000', 'hex').toString('base64')}`;
  const jpegDataUrl = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64')}`;
  const adminProductEdit = await request(`/api/products/${officeProductCreate.body.data.id}`, {
    method: 'PATCH',
    body: {
      unit: 'Pallet',
      category: extendedCategory,
      unit_price_cents: 525,
      image_data_url: jpegDataUrl,
    },
    cookie: adminCookie,
  });
  assert.equal(adminProductEdit.status, 200);
  assert.equal(adminProductEdit.body.data.unit, 'Pallet');
  assert.equal(adminProductEdit.body.data.category, extendedCategory);
  assert.equal(adminProductEdit.body.data.unit_price_cents, 525);
  const replacedProductImage = await fetch(`${baseUrl}/api/products/${officeProductCreate.body.data.id}/image`, {
    headers: { cookie: adminCookie },
  });
  assert.equal(replacedProductImage.status, 200);
  assert.equal(replacedProductImage.headers.get('content-type'), 'image/jpeg');
  try {
    const unauthenticatedPhotoUpload = await request('/api/auth/me/profile-photo', {
      method: 'PUT',
      body: { data_url: pngDataUrl },
    });
    assert.equal(unauthenticatedPhotoUpload.status, 401);

    const unsupportedPhoto = await request('/api/auth/me/profile-photo', {
      method: 'PUT',
      body: { data_url: 'data:image/svg+xml;base64,PHN2Zy8+' },
      cookie: agentCookie,
    });
    assert.equal(unsupportedPhoto.status, 400);

    const mismatchedPhoto = await request('/api/auth/me/profile-photo', {
      method: 'PUT',
      body: { data_url: `data:image/png;base64,${Buffer.from([0xff, 0xd8, 0xff]).toString('base64')}` },
      cookie: agentCookie,
    });
    assert.equal(mismatchedPhoto.status, 400);

    const oversizedPhoto = await request('/api/auth/me/profile-photo', {
      method: 'PUT',
      body: { data_url: `data:image/png;base64,${Buffer.alloc(512 * 1024 + 1).toString('base64')}` },
      cookie: agentCookie,
    });
    assert.equal(oversizedPhoto.status, 400);

    const uploadedPhoto = await request('/api/auth/me/profile-photo', {
      method: 'PUT',
      body: { data_url: pngDataUrl },
      cookie: agentCookie,
    });
    assert.equal(uploadedPhoto.status, 200);
    assert.equal(uploadedPhoto.body.data.profile_photo_data_url, pngDataUrl);

    const replacedPhoto = await request('/api/auth/me/profile-photo', {
      method: 'PUT',
      body: { data_url: jpegDataUrl },
      cookie: agentCookie,
    });
    assert.equal(replacedPhoto.status, 200);
    assert.equal(replacedPhoto.body.data.profile_photo_data_url, jpegDataUrl);

    const agentPhotoAfterLogin = await request('/api/auth/me', { cookie: agentCookie });
    assert.equal(agentPhotoAfterLogin.body.data.profile_photo_data_url, jpegDataUrl);
    const adminPhoto = await request('/api/auth/me', { cookie: adminCookie });
    assert.equal(adminPhoto.body.data.profile_photo_data_url, null);

    const removedPhoto = await request('/api/auth/me/profile-photo', {
      method: 'DELETE',
      cookie: agentCookie,
    });
    assert.equal(removedPhoto.status, 200);
    assert.equal(removedPhoto.body.data.profile_photo_data_url, null);
  } finally {
    await app.locals.db.prepare('UPDATE users SET profile_photo_data = ?, profile_photo_mime = ? WHERE id = ?')
      .run(savedProfilePhoto.profile_photo_data, savedProfilePhoto.profile_photo_mime, photoUserId);
  }
  const adminUsers = await request('/api/users?limit=100', { cookie: adminCookie });
  assert.equal(adminUsers.status, 200);
  const agentSignupRequests = await request('/api/signup-requests', { cookie: agentCookie });
  assert.equal(agentSignupRequests.status, 403);
  const pendingSignupRequests = await request('/api/signup-requests?status=PENDING&limit=100', { cookie: adminCookie });
  assert.equal(pendingSignupRequests.status, 200);
  const signupRequestId = (await app.locals.db.prepare('SELECT id FROM signup_requests WHERE username = ?').get('signup.smoke')).id;
  assert.ok(pendingSignupRequests.body.data.some((item) => item.id === signupRequestId));
  const invalidSignupApproval = await request(`/api/signup-requests/${signupRequestId}/approve`, {
    method: 'POST',
    body: { role: 'NOT_A_ROLE' },
    cookie: adminCookie,
  });
  assert.equal(invalidSignupApproval.status, 400);
  assert.equal((await app.locals.db.prepare('SELECT status FROM signup_requests WHERE id = ?').get(signupRequestId)).status, 'PENDING');
  assert.equal(await app.locals.db.prepare('SELECT id FROM users WHERE username = ?').get('signup.smoke'), undefined);
  const approvedSignup = await request(`/api/signup-requests/${signupRequestId}/approve`, {
    method: 'POST',
    body: { role: 'WAREHOUSE' },
    cookie: adminCookie,
  });
  assert.equal(approvedSignup.status, 201);
  assert.equal(approvedSignup.body.data.role, 'WAREHOUSE');
  assert.equal(approvedSignup.body.data.is_active, true);
  assert.equal((await app.locals.db.prepare('SELECT status FROM signup_requests WHERE id = ?').get(signupRequestId)).status, 'APPROVED');
  const approvedSignupLogin = await login('signup.smoke', 'signup1234');
  assert.ok(approvedSignupLogin);

  const declinedSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: { username: 'signup.declined.smoke', full_name: 'Declined Signup Smoke', password: 'signup1234' },
  });
  assert.equal(declinedSignup.status, 201);
  const declinedSignupId = (await app.locals.db.prepare('SELECT id FROM signup_requests WHERE username = ?').get('signup.declined.smoke')).id;
  const declineResult = await request(`/api/signup-requests/${declinedSignupId}/decline`, {
    method: 'POST',
    body: {},
    cookie: adminCookie,
  });
  assert.equal(declineResult.status, 200);
  assert.equal(declineResult.body.data.status, 'DECLINED');
  assert.equal(await app.locals.db.prepare('SELECT id FROM users WHERE username = ?').get('signup.declined.smoke'), undefined);
  const declinedSignupLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'signup.declined.smoke', password: 'signup1234' },
  });
  assert.equal(declinedSignupLogin.status, 403);
  assert.equal(declinedSignupLogin.body.error.code, 'SIGNUP_DECLINED');

  const cancelBody = { customer_id: 1, items: [{ product_id: simpleProduct.id, qty: 1 }] };
  const cancelSubmit = await request('/api/orders', { method: 'POST', body: cancelBody, cookie: agentCookie, headers: { 'Idempotency-Key': crypto.randomUUID() } });
  assert.equal(cancelSubmit.status, 201);
  const cancelled = await request(`/api/orders/${cancelSubmit.body.data.id}/cancel`, { method: 'POST', body: { reason: 'Smoke-test cancellation' }, cookie: officeCookie });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.data.status, 'CANCELLED');

  const insufficientBody = { customer_id: 1, items: [{ product_id: simpleProduct.id, qty: simpleProduct.available + 10000 }] };
  const insufficientKey = crypto.randomUUID();
  const insufficient = await request('/api/orders', { method: 'POST', body: insufficientBody, cookie: agentCookie, headers: { 'Idempotency-Key': insufficientKey } });
  assert.equal(insufficient.status, 409);
  const insufficientReplay = await request('/api/orders', { method: 'POST', body: insufficientBody, cookie: agentCookie, headers: { 'Idempotency-Key': insufficientKey } });
  assert.equal(insufficientReplay.status, 409);
  assert.equal(insufficientReplay.replayed, 'true');

  const intake = await request('/api/intake/parse', { method: 'POST', body: { raw_text: '1 case cola' }, cookie: agentCookie });
  assert.equal(intake.status, 501);

  const updatedSignupUser = await request(`/api/users/${approvedSignup.body.data.id}`, {
    method: 'PATCH',
    body: { full_name: 'Signup Smoke Updated', role: 'MANAGER' },
    cookie: adminCookie,
  });
  assert.equal(updatedSignupUser.status, 200);
  assert.equal(updatedSignupUser.body.data.full_name, 'Signup Smoke Updated');
  assert.equal(updatedSignupUser.body.data.role, 'MANAGER');

  const agentId = agentIdentity.body.data.id;
  const ownedOrderCount = (await app.locals.db.prepare('SELECT COUNT(*) AS count FROM orders WHERE agent_id = ?').get(agentId)).count;
  const ownedOrderAuditCount = (await app.locals.db.prepare(`SELECT COUNT(*) AS count FROM audit_log
    WHERE entity_type = 'ORDER' AND entity_id IN (SELECT id FROM orders WHERE agent_id = ?)`).get(agentId)).count;
  assert.ok(ownedOrderCount > 0);
  assert.ok(ownedOrderAuditCount > 0);
  const deactivatedAgent = await request(`/api/users/${agentId}`, {
    method: 'PATCH',
    body: { is_active: false },
    cookie: adminCookie,
  });
  assert.equal(deactivatedAgent.status, 200);
  assert.equal(deactivatedAgent.body.data.is_active, false);
  const disabledAgentLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'agent1', password: 'agent1234' },
  });
  assert.equal(disabledAgentLogin.status, 403);
  assert.equal(disabledAgentLogin.body.error.code, 'ACCOUNT_DISABLED');
  const disabledAgentSession = await request('/api/auth/me', { cookie: agentCookie });
  assert.equal(disabledAgentSession.status, 403);
  assert.equal((await app.locals.db.prepare('SELECT COUNT(*) AS count FROM orders WHERE agent_id = ?').get(agentId)).count, ownedOrderCount);
  assert.equal((await app.locals.db.prepare(`SELECT COUNT(*) AS count FROM audit_log
    WHERE entity_type = 'ORDER' AND entity_id IN (SELECT id FROM orders WHERE agent_id = ?)`).get(agentId)).count, ownedOrderAuditCount);
  for (let attempt = 0; attempt < 17; attempt += 1) {
    const failedLogin = await request('/api/auth/login', {
      method: 'POST',
      body: { username: `rate-limit-${attempt}`, password: 'invalid-password' },
    });
    assert.equal(failedLogin.status, 401);
  }
  const rateLimitedLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'rate-limit-final', password: 'invalid-password' },
  });
  assert.equal(rateLimitedLogin.status, 429);
  assert.equal(rateLimitedLogin.body.error.code, 'RATE_LIMITED');

  console.log(JSON.stringify({
    passed: true,
    checks: ['sqlite-foreign-keys', 'reserved-stock-constraint', 'auth-rate-limit', 'signup-pending', 'signup-admin-approval-decline', 'admin-user-edit-deactivation', 'profile-photo-self-service', 'role-access', 'agent-order-scope', 'product-read', 'product-image-upload-archive', 'idempotent-submit', 'hold-retains-reservation', 'approval', 'pick-pack-dispatch', 'return-restock', 'idempotency-endpoint-conflict', 'cancel-release', 'insufficient-stock-replay', 'm6-stub'],
  }, null, 2));
  await new Promise((resolve) => server.close(resolve));
  await app.locals.db.close();
  activeServer = null;
  activeApp = null;
}

main().catch(async (error) => {
  console.error(error);
  if (activeServer) await new Promise((resolve) => activeServer.close(resolve));
  await activeApp?.locals.db.close();
  process.exitCode = 1;
});
