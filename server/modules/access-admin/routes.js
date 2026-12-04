const express = require('express');
const env = require('../../config/env');
const { ROLES } = require('../../config/constants');
const { authenticate, createSessionToken } = require('../../shared/middleware/authenticate');
const requireRole = require('../../shared/middleware/require-role');
const { requireJsonBody, parsePagination, parseBooleanQuery, validationError } = require('../../shared/middleware/validate');
const { sendData, getPositiveId, requireText, requireInteger } = require('../../shared/http');
const { verifyPassword, hashPassword } = require('../../shared/utils/password');
const { recordAudit } = require('../../shared/audit/service');
const { rateLimit } = require('express-rate-limit');
const AppError = require('../../shared/errors/app-error');
const ERROR_CODES = require('../../shared/errors/error-codes');

const publicRouter = express.Router();
const protectedRouter = express.Router();
const auth = authenticate({ secret: env.sessionSecret });
const PROFILE_PHOTO_MAX_BYTES = 512 * 1024;
const authRateLimitMessage = {
  error: { code: ERROR_CODES.RATE_LIMITED, message: 'Too many requests. Try again later.' },
};
const signupRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: authRateLimitMessage,
});
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: authRateLimitMessage,
});
const protectedRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  keyGenerator: (req) => String(req.user.id),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: authRateLimitMessage,
});

function userProjection(row) {
  return { id: row.id, username: row.username, full_name: row.full_name, role: row.role, is_active: Boolean(row.is_active) };
}

function authUserProjection(row) {
  return {
    ...userProjection(row),
    profile_photo_data_url: row.profile_photo_data && row.profile_photo_mime
      ? `data:${row.profile_photo_mime};base64,${Buffer.from(row.profile_photo_data).toString('base64')}`
      : null,
  };
}

function parseProfilePhoto(dataUrl) {
  if (typeof dataUrl !== 'string' || dataUrl.length > 700000) {
    throw validationError([{ field: 'data_url', message: 'must be an image no larger than 512 KB' }]);
  }
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) {
    throw validationError([{ field: 'data_url', message: 'must be a JPEG, PNG, or WebP data URL' }]);
  }

  const [, mimeType, encoded] = match;
  const image = Buffer.from(encoded, 'base64');
  if (!image.length || image.length > PROFILE_PHOTO_MAX_BYTES || image.toString('base64') !== encoded) {
    throw validationError([{ field: 'data_url', message: 'must be a valid image no larger than 512 KB' }]);
  }
  const isPng = mimeType === 'image/png' && image.length >= 8
    && image.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  const isJpeg = mimeType === 'image/jpeg' && image.length >= 3
    && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
  const isWebp = mimeType === 'image/webp' && image.length >= 12
    && image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP';
  if (!isPng && !isJpeg && !isWebp) {
    throw validationError([{ field: 'data_url', message: 'image contents do not match the selected image type' }]);
  }
  return { image, mimeType };
}

function signupRequestProjection(row) {
  return { id: row.id, username: row.username, full_name: row.full_name, status: row.status, created_at: row.created_at };
}

function isDuplicateError(error) {
  return error.code === '23505' || error.errcode === 2067;
}

publicRouter.post('/auth/signup', signupRateLimit, requireJsonBody, async (req, res, next) => {
  try {
    const username = requireText(req.body?.username, 'username', { max: 100 });
    const fullName = requireText(req.body?.full_name, 'full_name', { max: 150 });
    const password = requireText(req.body?.password, 'password', { max: 200 });
    if (password.length < 8) throw validationError([{ field: 'password', message: 'must be at least 8 characters' }]);
    const passwordHash = hashPassword(password);

    await req.db.transaction(async (db) => {
      const existing = await db.prepare(`SELECT username FROM users WHERE username = ?
        UNION ALL SELECT username FROM signup_requests WHERE username = ? LIMIT 1`).get(username, username);
      if (existing) throw new AppError(409, ERROR_CODES.DUPLICATE, 'Username is unavailable');

      let request;
      try {
        request = await db.prepare(`INSERT INTO signup_requests (username, full_name, password_hash)
          VALUES (?, ?, ?) RETURNING id`).get(username, fullName, passwordHash);
      } catch (error) {
        if (isDuplicateError(error)) throw new AppError(409, ERROR_CODES.DUPLICATE, 'Username is unavailable');
        throw error;
      }
      await recordAudit(db, {
        action: 'SIGNUP_REQUESTED',
        entityType: 'SIGNUP_REQUEST',
        entityId: Number(request.id),
        after: { id: Number(request.id), username, full_name: fullName, status: 'PENDING' },
      });
    });

    return sendData(res, { status: 'PENDING', message: 'Pending approval' }, 201);
  } catch (error) {
    return next(error);
  }
});

publicRouter.post('/auth/login', loginRateLimit, requireJsonBody, async (req, res, next) => {
  try {
    const username = requireText(req.body?.username, 'username', { max: 100 });
    const password = requireText(req.body?.password, 'password', { max: 200 });
    const row = await req.db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!row) {
      const signupRequest = await req.db.prepare(`SELECT password_hash, status FROM signup_requests
        WHERE username = ? AND status IN ('PENDING','DECLINED')`).get(username);
      if (signupRequest && verifyPassword(password, signupRequest.password_hash)) {
        const pending = signupRequest.status === 'PENDING';
        throw new AppError(
          403,
          pending ? ERROR_CODES.SIGNUP_PENDING : ERROR_CODES.SIGNUP_DECLINED,
          pending ? 'Pending approval. An Admin must approve your account before you can sign in.' : 'This signup request was declined.',
        );
      }
      throw new AppError(401, ERROR_CODES.CREDENTIALS_INVALID, 'Invalid username or password');
    }
    if (!verifyPassword(password, row.password_hash)) {
      throw new AppError(401, ERROR_CODES.CREDENTIALS_INVALID, 'Invalid username or password');
    }
    if (!row.is_active) throw new AppError(403, ERROR_CODES.ACCOUNT_DISABLED, 'Account is disabled');

    const token = createSessionToken(row, env.sessionSecret);
    const secure = env.nodeEnv === 'production' ? '; Secure' : '';
    res.set('Set-Cookie', `op_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${secure}`);
    await recordAudit(req.db, { actorUserId: row.id, action: 'USER_LOGIN', entityType: 'USER', entityId: row.id });
    return sendData(res, authUserProjection(row));
  } catch (error) {
    return next(error);
  }
});

protectedRouter.use(auth, protectedRateLimit);

protectedRouter.post('/auth/logout', (_req, res) => {
  res.set('Set-Cookie', 'op_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  return res.status(204).send();
});

protectedRouter.get('/auth/me', async (req, res, next) => {
  try {
    const user = await req.db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!user) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'User not found');
    return sendData(res, authUserProjection(user));
  } catch (error) { return next(error); }
});

protectedRouter.put('/auth/me/profile-photo', requireJsonBody, async (req, res, next) => {
  try {
    const { image, mimeType } = parseProfilePhoto(req.body?.data_url);
    const user = await req.db.transaction(async (db) => {
      const before = await db.prepare('SELECT profile_photo_mime FROM users WHERE id = ?').get(req.user.id);
      if (!before) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'User not found');
      await db.prepare('UPDATE users SET profile_photo_data = ?, profile_photo_mime = ? WHERE id = ?')
        .run(image, mimeType, req.user.id);
      await recordAudit(db, {
        actorUserId: req.user.id,
        action: 'PROFILE_PHOTO_UPDATED',
        entityType: 'USER',
        entityId: req.user.id,
        before: { has_photo: Boolean(before.profile_photo_mime), mime_type: before.profile_photo_mime },
        after: { has_photo: true, mime_type: mimeType },
      });
      return db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    });
    return sendData(res, authUserProjection(user));
  } catch (error) { return next(error); }
});

protectedRouter.delete('/auth/me/profile-photo', async (req, res, next) => {
  try {
    const user = await req.db.transaction(async (db) => {
      const before = await db.prepare('SELECT profile_photo_mime FROM users WHERE id = ?').get(req.user.id);
      if (!before) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'User not found');
      await db.prepare('UPDATE users SET profile_photo_data = NULL, profile_photo_mime = NULL WHERE id = ?')
        .run(req.user.id);
      await recordAudit(db, {
        actorUserId: req.user.id,
        action: 'PROFILE_PHOTO_REMOVED',
        entityType: 'USER',
        entityId: req.user.id,
        before: { has_photo: Boolean(before.profile_photo_mime), mime_type: before.profile_photo_mime },
        after: { has_photo: false, mime_type: null },
      });
      return db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    });
    return sendData(res, authUserProjection(user));
  } catch (error) { return next(error); }
});

protectedRouter.get('/signup-requests', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = req.query.status === undefined ? 'PENDING' : String(req.query.status);
    const statuses = ['PENDING', 'APPROVED', 'DECLINED'];
    if (status !== 'ALL' && !statuses.includes(status)) {
      throw validationError([{ field: 'status', message: 'must be PENDING, APPROVED, DECLINED, or ALL' }]);
    }
    const where = status === 'ALL' ? '' : 'WHERE status = ?';
    const params = status === 'ALL' ? [] : [status];
    const total = (await req.db.prepare(`SELECT COUNT(*) AS total FROM signup_requests ${where}`).get(...params)).total;
    const rows = await req.db.prepare(`SELECT id, username, full_name, status, created_at
      FROM signup_requests ${where} ORDER BY created_at, id LIMIT ? OFFSET ?`).all(...params, limit, offset);
    return sendData(res, rows.map(signupRequestProjection), 200, { page, limit, total });
  } catch (error) { return next(error); }
});

protectedRouter.post('/signup-requests/:id/approve', requireRole('ADMIN'), requireJsonBody, async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    const role = req.body?.role;
    if (!ROLES.includes(role)) throw validationError([{ field: 'role', message: 'invalid role' }]);
    const user = await req.db.transaction(async (db) => {
      const request = await db.prepare('SELECT id, username, full_name, status FROM signup_requests WHERE id = ?').get(id);
      if (!request) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Signup request not found');
      if (request.status !== 'PENDING') {
        throw new AppError(409, ERROR_CODES.INVALID_TRANSITION, 'Signup request is no longer pending');
      }

      let result;
      try {
        result = await db.prepare(`INSERT INTO users (username, full_name, password_hash, role)
          SELECT username, full_name, password_hash, ? FROM signup_requests WHERE id = ? RETURNING id`).get(role, id);
      } catch (error) {
        if (isDuplicateError(error)) throw new AppError(409, ERROR_CODES.DUPLICATE, 'Username already exists');
        throw error;
      }
      const userId = Number(result.id);
      await db.prepare(`UPDATE signup_requests SET status = 'APPROVED', decided_at = CURRENT_TIMESTAMP, decided_by = ?
        WHERE id = ?`).run(req.user.id, id);
      const createdUser = await db.prepare('SELECT id, username, full_name, role, is_active FROM users WHERE id = ?').get(userId);
      await recordAudit(db, {
        actorUserId: req.user.id,
        action: 'SIGNUP_APPROVED',
        entityType: 'SIGNUP_REQUEST',
        entityId: id,
        before: { ...request },
        after: { id, username: request.username, full_name: request.full_name, status: 'APPROVED', role, user_id: userId },
      });
      return userProjection(createdUser);
    });
    return sendData(res, user, 201);
  } catch (error) { return next(error); }
});

protectedRouter.post('/signup-requests/:id/decline', requireRole('ADMIN'), requireJsonBody, async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    const request = await req.db.transaction(async (db) => {
      const before = await db.prepare('SELECT id, username, full_name, status FROM signup_requests WHERE id = ?').get(id);
      if (!before) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Signup request not found');
      if (before.status !== 'PENDING') {
        throw new AppError(409, ERROR_CODES.INVALID_TRANSITION, 'Signup request is no longer pending');
      }
      await db.prepare(`UPDATE signup_requests SET status = 'DECLINED', decided_at = CURRENT_TIMESTAMP, decided_by = ?
        WHERE id = ?`).run(req.user.id, id);
      const after = await db.prepare('SELECT id, username, full_name, status, created_at FROM signup_requests WHERE id = ?').get(id);
      await recordAudit(db, {
        actorUserId: req.user.id,
        action: 'SIGNUP_DECLINED',
        entityType: 'SIGNUP_REQUEST',
        entityId: id,
        before,
        after,
      });
      return signupRequestProjection(after);
    });
    return sendData(res, request);
  } catch (error) { return next(error); }
});

protectedRouter.get('/users', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const role = req.query.role;
    if (role !== undefined && !ROLES.includes(role)) throw validationError([{ field: 'role', message: 'invalid role' }]);
    const isActive = parseBooleanQuery(req.query.is_active, 'is_active');
    const where = [];
    const params = [];
    if (role) { where.push('role = ?'); params.push(role); }
    if (isActive !== undefined) { where.push('is_active = ?'); params.push(isActive ? 1 : 0); }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = (await req.db.prepare(`SELECT COUNT(*) AS total FROM users ${clause}`).get(...params)).total;
    const rows = (await req.db.prepare(`SELECT id, username, full_name, role, is_active, created_at
      FROM users ${clause} ORDER BY id LIMIT ? OFFSET ?`).all(...params, limit, offset)).map(userProjection);
    return sendData(res, rows, 200, { page, limit, total });
  } catch (error) { return next(error); }
});

protectedRouter.post('/users', requireRole('ADMIN'), requireJsonBody, async (req, res, next) => {
  try {
    const username = requireText(req.body?.username, 'username', { max: 100 });
    const fullName = requireText(req.body?.full_name, 'full_name', { max: 150 });
    const password = requireText(req.body?.password, 'password', { max: 200 });
    if (password.length < 8) throw validationError([{ field: 'password', message: 'must be at least 8 characters' }]);
    const role = req.body?.role;
    if (!ROLES.includes(role)) throw validationError([{ field: 'role', message: 'invalid role' }]);
    const user = await req.db.transaction(async (db) => {
      const pendingSignup = await db.prepare("SELECT id FROM signup_requests WHERE username = ? AND status = 'PENDING'").get(username);
      if (pendingSignup) throw new AppError(409, ERROR_CODES.DUPLICATE, 'Username has a pending signup request');
      let result;
      try {
        result = await db.prepare('INSERT INTO users (username, full_name, password_hash, role) VALUES (?, ?, ?, ?) RETURNING id').get(username, fullName, hashPassword(password), role);
      } catch (error) {
        if (isDuplicateError(error)) throw new AppError(409, ERROR_CODES.DUPLICATE, 'Username already exists');
        throw error;
      }
      const createdUser = await db.prepare('SELECT id, username, full_name, role, is_active, created_at FROM users WHERE id = ?').get(result.id);
      await recordAudit(db, { actorUserId: req.user.id, action: 'USER_CREATED', entityType: 'USER', entityId: createdUser.id, after: createdUser });
      return createdUser;
    });
    return sendData(res, userProjection(user), 201);
  } catch (error) { return next(error); }
});

protectedRouter.patch('/users/:id', requireRole('ADMIN'), requireJsonBody, async (req, res, next) => {
  try {
    const id = getPositiveId(req.params.id);
    const before = await req.db.prepare('SELECT id, username, full_name, role, is_active FROM users WHERE id = ?').get(id);
    if (!before) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'User not found');
    const fields = [];
    const params = [];
    if (req.body.full_name !== undefined) { fields.push('full_name = ?'); params.push(requireText(req.body.full_name, 'full_name', { max: 150 })); }
    if (req.body.password !== undefined) {
      const password = requireText(req.body.password, 'password', { max: 200 });
      if (password.length < 8) throw validationError([{ field: 'password', message: 'must be at least 8 characters' }]);
      fields.push('password_hash = ?'); params.push(hashPassword(password));
    }
    if (req.body.role !== undefined) {
      if (!ROLES.includes(req.body.role)) throw validationError([{ field: 'role', message: 'invalid role' }]);
      fields.push('role = ?'); params.push(req.body.role);
    }
    if (req.body.is_active !== undefined) {
      if (typeof req.body.is_active !== 'boolean') throw validationError([{ field: 'is_active', message: 'must be boolean' }]);
      fields.push('is_active = ?'); params.push(req.body.is_active ? 1 : 0);
    }
    if (!fields.length) throw validationError([{ field: 'body', message: 'must include an editable field' }]);
    params.push(id);
    await req.db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    const after = await req.db.prepare('SELECT id, username, full_name, role, is_active FROM users WHERE id = ?').get(id);
    await recordAudit(req.db, { actorUserId: req.user.id, action: 'USER_UPDATED', entityType: 'USER', entityId: id, before, after });
    return sendData(res, userProjection(after));
  } catch (error) { return next(error); }
});

protectedRouter.get('/audit-log', requireRole('ADMIN', 'MANAGER'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const where = [];
    const params = [];
    const textFilters = [['entity_type', 'entity_type'], ['action', 'action']];
    for (const [column, queryKey] of textFilters) {
      if (req.query[queryKey] !== undefined) { where.push(`${column} = ?`); params.push(requireText(req.query[queryKey], queryKey, { max: 100 })); }
    }
    if (req.query.entity_id !== undefined) { where.push('entity_id = ?'); params.push(requireInteger(Number(req.query.entity_id), 'entity_id', { min: 1 })); }
    if (req.query.actor_id !== undefined) { where.push('actor_user_id = ?'); params.push(requireInteger(Number(req.query.actor_id), 'actor_id', { min: 1 })); }
    if (req.query.from !== undefined) { where.push('created_at >= ?'); params.push(`${req.query.from}T00:00:00.000Z`); }
    if (req.query.to !== undefined) { where.push('created_at < ?'); params.push(`${req.query.to}T23:59:59.999Z`); }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = (await req.db.prepare(`SELECT COUNT(*) AS total FROM audit_log ${clause}`).get(...params)).total;
    const rows = (await req.db.prepare(`SELECT id, actor_user_id, action, entity_type, entity_id,
      before_json AS before, after_json AS after, note, created_at
      FROM audit_log ${clause} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset))
      .map((row) => ({ ...row, before: row.before ? JSON.parse(row.before) : null, after: row.after ? JSON.parse(row.after) : null }));
    return sendData(res, rows, 200, { page, limit, total });
  } catch (error) { return next(error); }
});

protectedRouter.get('/settings', requireRole('MANAGER', 'ADMIN'), async (req, res) => {
  const rows = await req.db.prepare('SELECT key, value, description, updated_by, updated_at FROM settings ORDER BY key').all();
  return sendData(res, rows);
});

protectedRouter.patch('/settings/:key', requireRole('ADMIN'), requireJsonBody, async (req, res, next) => {
  try {
    const key = requireText(req.params.key, 'key', { max: 100 });
    const value = String(req.body?.value ?? '').trim();
    if (!value) throw validationError([{ field: 'value', message: 'must not be empty' }]);
    const current = await req.db.prepare('SELECT * FROM settings WHERE key = ?').get(key);
    if (!current) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Setting not found');
    if (!/^\d+(\.\d+)?$/.test(value)) throw validationError([{ field: 'value', message: 'must be numeric' }]);
    await req.db.prepare("UPDATE settings SET value = ?, updated_by = ?, updated_at = CAST(CURRENT_TIMESTAMP AS TEXT) WHERE key = ?").run(value, req.user.id, key);
    const updated = await req.db.prepare('SELECT key, value, description, updated_by, updated_at FROM settings WHERE key = ?').get(key);
    await recordAudit(req.db, { actorUserId: req.user.id, action: 'SETTING_UPDATED', entityType: 'SETTING', entityId: null, before: current, after: updated });
    return sendData(res, updated);
  } catch (error) { return next(error); }
});

module.exports = { publicRouter, protectedRouter };
