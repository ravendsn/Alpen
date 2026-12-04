(() => {
  'use strict';

  function normalizeApiBase(value) {
    if (!value) return null;
    const trimmed = String(value).trim().replace(/\/+$/, '');
    if (!trimmed) return null;
    return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
  }

  function resolveApiBase() {
    const queryBase = new URLSearchParams(window.location.search).get('apiBase');
    const configuredBase = queryBase || window.ORDER_PULSE_API_BASE || window.localStorage.getItem('orderPulseApiBase');
    if (configuredBase) return normalizeApiBase(configuredBase);
    const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    const separateDevPort = localHost && window.location.port && window.location.port !== '3000';
    return separateDevPort ? `${window.location.protocol}//${window.location.hostname}:3000/api` : '/api';
  }

  const API = resolveApiBase();
  const API_CREDENTIALS = API.startsWith('/') ? 'same-origin' : 'include';
  const ACCOUNTS_STORAGE_KEY = 'orderPulseAccounts';
  const ROLE_LABELS = { AGENT: 'Sales agent', OFFICE: 'Office', WAREHOUSE: 'Warehouse', MANAGER: 'Manager', ADMIN: 'Administrator' };
  const ROLE_VIEWS = {
    AGENT: [{ id: 'agent', label: 'Order desk', icon: 'arrow' }, { id: 'orders', label: 'My orders', icon: 'list' }, { id: 'customers', label: 'Customers', icon: 'users' }, { id: 'products', label: 'Product catalog', icon: 'box' }],
    OFFICE: [{ id: 'approvals', label: 'Approval queue', icon: 'check' }, { id: 'agent', label: 'Create order', icon: 'plus' }, { id: 'orders', label: 'Orders', icon: 'list' }, { id: 'customers', label: 'Customers', icon: 'users' }, { id: 'returns', label: 'Returns desk', icon: 'return' }, { id: 'feedback', label: 'Issues & feedback', icon: 'flag' }, { id: 'office-analytics', label: 'Analytics', icon: 'chart' }, { id: 'products', label: 'Product catalog', icon: 'box' }],
    WAREHOUSE: [{ id: 'warehouse', label: 'Fulfillment board', icon: 'grid' }, { id: 'returns', label: 'Returns desk', icon: 'return' }, { id: 'inventory', label: 'Inventory', icon: 'box' }, { id: 'feedback', label: 'Issues & feedback', icon: 'flag' }],
    MANAGER: [{ id: 'manager', label: 'Command center', icon: 'chart' }, { id: 'orders', label: 'Orders', icon: 'list' }, { id: 'approvals', label: 'Approvals', icon: 'check' }, { id: 'warehouse', label: 'Fulfillment', icon: 'grid' }, { id: 'feedback', label: 'Issues & feedback', icon: 'flag' }, { id: 'products', label: 'Product catalog', icon: 'box' }],
    ADMIN: [{ id: 'admin', label: 'Admin console', icon: 'settings' }, { id: 'manager', label: 'Business signal', icon: 'chart' }, { id: 'orders', label: 'Orders', icon: 'list' }, { id: 'products', label: 'Product catalog', icon: 'box' }, { id: 'feedback', label: 'Issues & feedback', icon: 'flag' }, { id: 'approvals', label: 'Approvals', icon: 'check' }],
  };
  const ICONS = {
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6h12M7 12h12M7 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    users: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3.5 19c.7-3 2.4-4.5 5.5-4.5s4.8 1.5 5.5 4.5M16 5.5a3 3 0 0 1 0 5.8M17 14.7c2.2.7 3.3 2.1 3.6 4.3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    box: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 4.2v9.6L12 21l-8-4.2V7.2L12 3Z M4.4 7.4 12 11.5l7.6-4.1M12 11.5V21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m8 12 2.6 2.6L16.5 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5M4 19h16M7 15l3-4 3 2 4-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="14" y="4" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="4" y="14" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="14" y="14" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
    flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4m0 1h11l-2 3 2 3H5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m19 13.5 1.2 1-.9 1.6-1.5-.4a7.9 7.9 0 0 1-1.6 1l-.2 1.6h-1.9l-.5-1.5a7.9 7.9 0 0 1-1.9 0l-.5 1.5h-1.9l-.2-1.6a7.9 7.9 0 0 1-1.6-1l-1.5.4-.9-1.6 1.2-1a7.5 7.5 0 0 1 0-2l-1.2-1 .9-1.6 1.5.4a7.9 7.9 0 0 1 1.6-1l.2-1.6h1.9l.5 1.5a7.9 7.9 0 0 1 1.9 0l.5-1.5h1.9l.2 1.6a7.9 7.9 0 0 1 1.6 1l1.5-.4.9 1.6-1.2 1a7.5 7.5 0 0 1 0 2Z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    return: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h10a4 4 0 0 1 4 4v2M5 7l3-3M5 7l3 3M19 17H9a4 4 0 0 1-4-4v-2m14 6-3 3m3-3-3-3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  const state = { user: null, view: null, viewHistory: [], approvalPage: 1, liveEvents: [], notifications: [], charts: [], returnOrder: null, orderItems: [], selectedProduct: null, cachedProducts: [], cachedCustomers: [], feedbackCases: [], busy: false };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  class ApiError extends Error {
    constructor(message, payload, status) { super(message); this.payload = payload; this.status = status; }
  }

  async function api(path, options = {}) {
    const config = { credentials: API_CREDENTIALS, ...options, headers: { ...(options.headers || {}) } };
    if (config.body && typeof config.body !== 'string') { config.headers['Content-Type'] = 'application/json'; config.body = JSON.stringify(config.body); }
    let response;
    try { response = await fetch(`${API}${path}`, config); } catch (error) { throw new ApiError(`Cannot reach the Alpen API at ${API}. Start the backend with "npm start".`, { error: { message: error.message } }, 0); }
    const text = await response.text();
    let payload = null;
    try { payload = text ? JSON.parse(text) : null; } catch { payload = { error: { message: text } }; }
    if (!response.ok) {
      const missingSameOriginApi = API.startsWith('/') && [404, 405].includes(response.status);
      const message = missingSameOriginApi
        ? `API route ${path} is unavailable on this host (HTTP ${response.status}). Deploy the Express API and configure this frontend to reach it.`
        : payload?.error?.message || `Request failed (${response.status})`;
      throw new ApiError(message, payload, response.status);
    }
    return { value: payload?.data, meta: payload?.meta, response };
  }

  const money = (cents = 0) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(cents) / 100);
  const pesosToCentavos = (value) => {
    const match = /^(?:(\d+)(?:\.(\d{0,2}))?|\.(\d{1,2}))$/.exec(String(value ?? '').trim());
    if (!match) throw new Error('Enter a peso amount with up to two decimal places.');
    const wholePesos = Number(match[1] || 0);
    const centavos = wholePesos * 100 + Number((match[2] ?? match[3] ?? '').padEnd(2, '0') || 0);
    if (!Number.isSafeInteger(centavos)) throw new Error('The price is too large to save safely.');
    return centavos;
  };
  const centavosToPesosInput = (centavos) => (Number(centavos) / 100).toFixed(2);
  const number = (value = 0) => new Intl.NumberFormat('en-PH').format(Number(value));
  const dateTime = (value) => value ? new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
  const dateOnly = (value) => value ? new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium' }).format(new Date(`${value}T00:00:00Z`)) : '—';
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[character]));
  const roleOptionsMarkup = (selectedRole = '') => Object.entries(ROLE_LABELS).map(([role, label]) => `<option value="${role}" ${role === selectedRole ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('');
  const initials = (name = 'OP') => name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const icon = (name) => ICONS[name] || ICONS.grid;
  const STATUS_LABELS = { PENDING_APPROVAL: 'Needs approval', ON_HOLD: 'On hold', CUSTOMER_ORDER: 'Customer order', IN_PROGRESS: 'In progress', PARTIALLY_RETURNED: 'Partially returned', FULFILLED: 'Fulfilled', GENERATED: 'Ready to pick', PACKED: 'Packed', DISPATCHED: 'Dispatched', CANCELLED: 'Cancelled', REJECTED: 'Rejected', APPROVED: 'Approved' };
  const statusLabel = (value) => STATUS_LABELS[String(value || '').toUpperCase()] || String(value || 'Unknown').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  const statusBadge = (value) => `<span class="status-badge status-${String(value || '').toLowerCase()}">${escapeHtml(statusLabel(value))}</span>`;
  const slug = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const productCategoryClass = (product) => slug(product?.category || 'default');
  const canManageProducts = () => ['ADMIN', 'OFFICE'].includes(state.user?.role);
  const canEditProducts = () => state.user?.role === 'ADMIN';
  const PRODUCT_CATEGORY_SUGGESTIONS = [
    'Food & Beverage',
    'Office Supplies',
    'Hardware & Tools',
    'Electronics',
    'Cleaning & Janitorial',
    'Personal Care',
    'Packaging',
    'Other',
  ];
  const productCategoryDatalist = () => `<datalist id="product-category-options">${PRODUCT_CATEGORY_SUGGESTIONS.map((category) => `<option value="${escapeHtml(category)}"></option>`).join('')}</datalist>`;
  const PRODUCT_IMAGES = Object.freeze({
    'CLA-15L': './assets/products/cola-15l.jpg',
    'COL-330': './assets/products/cola-330.jpg',
    'ENE-250': './assets/products/energy-drink.jpg',
    'TST-350': './assets/products/iced-tea.jpg',
    'ISO-500': './assets/products/isotonic.jpg',
    'BEER-330': './assets/products/lager-beer.jpg',
    'LEM-1L': './assets/products/lemon-soda.jpg',
    'MWT-500': './assets/products/mineral-water.jpg',
    'JCE-1L': './assets/products/orange-juice.jpg',
    'COF-240': './assets/products/ready-coffee.jpg',
    'SDA-330': './assets/products/soda-assorted.jpg',
    'SPW-500': './assets/products/sparkling-water.jpg',
  });

  function productArt(product, compact = false) {
    const cls = productCategoryClass(product);
    return `<div class="product-art ${cls}${compact ? ' compact' : ''}" aria-hidden="true"><svg viewBox="0 0 60 90"><path d="M24 8h12v12l5 8v47c0 4-3 7-7 7H26c-4 0-7-3-7-7V28l5-8V8Z" fill="rgba(139,185,217,.16)" stroke="currentColor" stroke-width="2"/><path d="M20 42h20M20 57h20" stroke="currentColor" stroke-width="2" opacity=".75"/><path d="M27 8h6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></div>`;
  }

  function productThumb(product, compact = false) {
    const productId = Number(product?.id ?? product?.product_id);
    const image = product?.has_image
      ? `${API}/products/${productId}/image`
      : PRODUCT_IMAGES[String(product?.sku || '').toUpperCase()];
    if (!image) return productArt(product, compact);
    const size = compact ? 64 : 104;
    return `<div class="product-thumb-wrap${compact ? ' compact' : ''}"><img class="product-thumb" src="${escapeHtml(image)}" alt="${escapeHtml(product.name)} product image" width="${size}" height="${size}" loading="lazy" decoding="async" crossorigin="use-credentials" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="product-thumb-fallback" hidden>${productArt(product, compact)}</span></div>`;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The image could not be read. Choose another file and try again.'));
      reader.readAsDataURL(file);
    });
  }

  function showToast(message, tone = 'info') {
    const region = $('#toast-region');
    const item = document.createElement('div'); item.className = `toast toast-${tone}`; item.textContent = message; region.append(item);
    setTimeout(() => item.remove(), 4200);
  }

  function triggerWorkspaceMotion(className, target) {
    const element = typeof target === 'string' ? $(target) : target;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    element.classList.remove(className);
    window.requestAnimationFrame(() => element.classList.add(className));
  }

  function showScreen(name) {
    $('#intro-screen').classList.toggle('is-hidden', name !== 'intro');
    $('#landing-screen').classList.toggle('is-hidden', name !== 'landing');
    $('#login-screen').classList.toggle('is-hidden', name !== 'login');
    $('#register-screen').classList.toggle('is-hidden', name !== 'register');
    $('#app-shell').classList.toggle('is-hidden', name !== 'app');
    if (name === 'app') triggerWorkspaceMotion('workspace-entrance', '#app-shell');
    if (name !== 'app') $('#modal-root').innerHTML = '';
  }

  function renderNav() {
    const nav = $('#primary-nav');
    nav.innerHTML = (ROLE_VIEWS[state.user.role] || []).map((item) => `<button type="button" class="nav-item ${item.id === state.view ? 'is-active' : ''}" data-view="${item.id}"><span class="nav-icon">${icon(item.icon)}</span><span>${item.label}</span></button>`).join('');
  }

  function renderAvatar(element, photoDataUrl) {
    if (!element) return;
    element.replaceChildren();
    if (photoDataUrl) {
      const image = document.createElement('img');
      image.className = 'avatar-image';
      image.alt = '';
      image.src = photoDataUrl;
      image.addEventListener('error', () => {
        if (image.parentElement === element) renderAvatar(element, null);
      }, { once: true });
      element.append(image);
      return;
    }
    element.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 20c.7-3.7 3.2-5.7 7.5-5.7s6.8 2 7.5 5.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  }

  function renderUser() {
    const name = state.user.full_name;
    const role = ROLE_LABELS[state.user.role] || state.user.role;
    $('#user-name').textContent = name;
    $('#user-role').textContent = role;
    renderAvatar($('#user-avatar'), state.user.profile_photo_data_url);
  }

  function rememberedAccounts() {
    try {
      const accounts = JSON.parse(window.localStorage.getItem(ACCOUNTS_STORAGE_KEY) || '[]');
      return Array.isArray(accounts)
        ? accounts.filter((account) => account && Number.isInteger(account.id) && account.username && account.full_name)
        : [];
    } catch {
      return [];
    }
  }
  function rememberAccount(user) {
    const accounts = rememberedAccounts().filter((account) => account.id !== user.id);
    accounts.unshift({ id: user.id, username: user.username, full_name: user.full_name });
    try {
      window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts.slice(0, 10)));
    } catch {
      showToast('This browser could not save account switching details.', 'warning');
    }
  }
  function renderAccountMenu() {
    const accountsRoot = $('#account-menu-accounts');
    if (!accountsRoot) return;
    const otherAccounts = rememberedAccounts().filter((account) => account.id !== state.user?.id);
    accountsRoot.innerHTML = otherAccounts.length
      ? otherAccounts.map((account) => `<button class="account-menu-account" type="button" data-switch-account="${account.id}"><strong>${escapeHtml(account.full_name)}</strong><small>${escapeHtml(account.username)}</small></button>`).join('')
      : '<p class="account-menu-empty">No other accounts remembered on this device.</p>';
  }
  function closeAccountMenu(returnFocus = false) {
    $('#account-menu')?.classList.add('is-hidden');
    $('#sidebar-profile')?.setAttribute('aria-expanded', 'false');
    if (returnFocus) $('#sidebar-profile')?.focus();
  }
  function openLoginScreen() {
    $('#login-title').textContent = 'Step into the clear view.';
    $('#login-copy').textContent = 'Sign in to the workspace built for sales, office, warehouse, and business signal.';
    $('#login-username').value = '';
    $('#login-password').value = '';
    $('#login-error').textContent = '';
    $('#cancel-account-login').classList.toggle('is-hidden', !state.user);
    closeAccountMenu();
    showScreen('login');
    $('#login-username').focus();
  }
  function openAccountLogin(username, mode) {
    $('#login-title').textContent = mode === 'switch' ? 'Switch account' : 'Add account';
    $('#login-copy').textContent = mode === 'switch'
      ? `Sign in as ${username} to switch accounts.`
      : 'Sign in to add another existing account to this device.';
    $('#login-username').value = username;
    $('#login-password').value = '';
    $('#login-error').textContent = '';
    $('#cancel-account-login').classList.toggle('is-hidden', !state.user);
    if (state.sse) { state.sse.close(); state.sse = null; }
    closeAccountMenu();
    showScreen('login');
    (username ? $('#login-password') : $('#login-username')).focus();
  }
  async function cancelAccountLogin() {
    if (!state.user) { openLoginScreen(); return; }
    $('#login-password').value = '';
    $('#login-error').textContent = '';
    $('#login-title').textContent = 'Step into the clear view.';
    $('#login-copy').textContent = 'Sign in to the workspace built for sales, office, warehouse, and business signal.';
    $('#cancel-account-login').classList.add('is-hidden');
    showScreen('app');
    renderUser();
    renderNav();
    loadNotifications();
    connectSse();
    await renderView();
  }

  function defaultView() { return state.user.role === 'MANAGER' ? 'manager' : state.user.role === 'ADMIN' ? 'admin' : ROLE_VIEWS[state.user.role]?.[0]?.id || 'agent'; }
  function canAccessView(view) { return Boolean(state.user && (ROLE_VIEWS[state.user.role] || []).some((item) => item.id === view)); }
  function setBreadcrumb(label) { $('#breadcrumb').textContent = label; }
  function updateBackButton() { const button = $('#back-button'); if (button) button.disabled = state.viewHistory.length === 0; }
  async function renderWorkspaceViewWithMotion(viewPromise, root) {
    await viewPromise;
    triggerWorkspaceMotion('workspace-view-transition', root);
  }
  async function navigateToView(view) {
    if (!view) return;
    if (!canAccessView(view)) { showToast('That workspace command is not available for your role.', 'error'); return; }
    if (view !== state.view) {
      if (state.view) state.viewHistory.push(state.view);
      state.view = view;
      updateBackButton();
    }
    await renderView();
  }

  function notificationStorageKey() { return `orderPulseNotifications:${state.user?.id || 'anonymous'}`; }
  function loadNotifications() { try { state.notifications = JSON.parse(window.localStorage.getItem(notificationStorageKey()) || '[]'); } catch { state.notifications = []; } renderNotificationCenter(); }
  function saveNotifications() { window.localStorage.setItem(notificationStorageKey(), JSON.stringify(state.notifications.slice(0, 100))); }
  function addNotification(eventName, payload = {}) {
    const view = eventName === 'approval.aging' ? 'approvals' : eventName === 'stock.changed' ? 'products' : 'orders';
    const title = eventName === 'stock.changed' ? 'Stock changed' : eventName === 'order.status_changed' ? 'Order status changed' : eventName === 'notice.sent' ? 'Follow-up sent' : 'Approval needs attention';
    const body = eventName === 'stock.changed' ? `Product ${payload.product_id}: ${number(payload.available)} available` : eventName === 'order.status_changed' ? `${payload.order_no || `Order ${payload.order_id}`} is now ${statusLabel(payload.status)}` : eventName === 'notice.sent' ? `${statusLabel(payload.department)} · ${payload.note}` : 'An approval is aging and needs a decision.';
    const item = { id: `${Date.now()}-${Math.random()}`, eventName, title, body, view, unread: true, createdAt: new Date().toISOString(), payload };
    state.notifications.unshift(item);
    state.notifications = state.notifications.slice(0, 100); saveNotifications(); renderNotificationCenter();
    return item;
  }
  function renderNotificationCenter() {
    const center = $('#notification-center'); const badge = $('#notification-badge'); if (!center || !badge) return;
    const unread = state.notifications.filter((item) => item.unread).length; badge.textContent = unread > 99 ? '+99' : unread; badge.classList.toggle('is-hidden', unread === 0);
    center.innerHTML = `<div class="notification-head"><strong>Notifications</strong><div class="inline-actions"><button class="button button-ghost button-compact" type="button" data-mark-all-read="true">Mark read</button><button class="button button-ghost button-compact" type="button" data-clear-notifications="true">Clear</button></div><button class="button button-ghost button-compact notification-close" type="button" data-close-notifications="true" aria-label="Close notifications" title="Close notifications">×</button></div><div class="notification-list">${state.notifications.length ? state.notifications.slice(0, 30).map((item) => `<div class="notification-item ${item.unread ? 'unread' : ''}"><span class="status-dot" aria-hidden="true"></span><div class="notification-item-main"><button class="notification-main" type="button" data-notification-id="${item.id}"><p>${escapeHtml(item.title)}</p><small>${escapeHtml(item.body)} · ${dateTime(item.createdAt)}</small></button>${item.eventName === 'notice.sent' ? `<button class="button button-ghost button-compact notification-report" type="button" data-notification-report="${item.id}">Report</button>` : ''}</div><button type="button" data-dismiss-notification="${item.id}" aria-label="Dismiss notification">×</button></div>`).join('') : '<div class="notification-empty">You are all caught up.</div>'}</div>`;
  }
  function connectSse() {
    if (state.sse) state.sse.close();
    const stream = new EventSource(`${API}/alerts/stream`, { withCredentials: API_CREDENTIALS === 'include' }); state.sse = stream;
    const setConnection = (connected) => { $('#sse-dot').classList.toggle('status-dot-muted', !connected); $('#sse-label').textContent = connected ? 'Live updates connected' : 'Reconnecting live updates'; };
    stream.onopen = () => setConnection(true); stream.onerror = () => setConnection(false);
    ['stock.changed', 'order.status_changed', 'approval.aging'].forEach((eventName) => stream.addEventListener(eventName, (event) => { let payload = {}; try { payload = JSON.parse(event.data); } catch {} state.liveEvents.unshift({ eventName, payload, id: `${Date.now()}-${Math.random()}` }); state.liveEvents = state.liveEvents.slice(0, 4); addNotification(eventName, payload); if (state.view === 'manager' || state.view === 'office-analytics') setTimeout(() => renderView(true), 500); }));
  }

  async function signIn(username, password) {
    $('#login-error').textContent = '';
    const button = $('#login-submit');
    if (!username || !password) { $('#login-error').textContent = 'Enter your username and password to continue.'; return; }
    button?.classList.add('is-loading');
    if (button) { button.disabled = true; button.innerHTML = '<span class="spinner" aria-hidden="true"></span> Signing in…'; }
    try {
      const result = await api('/auth/login', { method: 'POST', body: { username, password } });
      state.user = result.value;
      rememberAccount(state.user);
      state.view = defaultView();
      state.viewHistory = [];
      state.approvalPage = 1;
      state.orderItems = [];
      state.selectedProduct = null;
      state.cachedProducts = [];
      state.cachedCustomers = [];
      state.feedbackCases = [];
      state.liveEvents = [];
      state.returnOrder = null;
      $('#cancel-account-login').classList.add('is-hidden');
      $('#login-title').textContent = 'Step into the clear view.';
      $('#login-copy').textContent = 'Sign in to the workspace built for sales, office, warehouse, and business signal.';
      closeAccountMenu();
      updateBackButton();
      showScreen('app');
      renderUser();
      renderNav();
      loadNotifications();
      connectSse();
      await renderView();
    }
    catch (error) { $('#login-error').textContent = error.message; }
    finally { if (button) { button.disabled = false; button.classList.remove('is-loading'); button.innerHTML = 'Sign in <span aria-hidden="true">→</span>'; } }
  }
  async function submitSignup(fullName, username, password) {
    const error = $('#signup-error');
    const status = $('#signup-status');
    const button = $('#signup-submit');
    error.textContent = '';
    status.textContent = '';
    if (!fullName || !username || !password) { error.textContent = 'Enter your name, username, and password to request access.'; return; }
    if (password.length < 8) { error.textContent = 'Use a password with at least 8 characters.'; return; }
    button.disabled = true;
    button.classList.add('is-loading');
    button.innerHTML = '<span class="spinner" aria-hidden="true"></span> Submitting…';
    try {
      const result = await api('/auth/signup', { method: 'POST', body: { full_name: fullName, username, password } });
      status.textContent = `${result.value.message}. An Admin must approve your account before you can sign in.`;
      $('#signup-form').reset();
    } catch (signupError) {
      error.textContent = signupError.message;
    } finally {
      button.disabled = false;
      button.classList.remove('is-loading');
      button.innerHTML = 'Request access <span aria-hidden="true">→</span>';
    }
  }
  async function signOut() { try { await api('/auth/logout', { method: 'POST' }); } catch {} closeAccountMenu(); state.user = null; state.view = null; state.viewHistory = []; updateBackButton(); if (state.sse) state.sse.close(); closeModal(); closeNotificationCenter(); showScreen('landing'); }

  function shell(title, kicker, copy, content, action = '') { return `<div class="page-intro"><div><p class="page-kicker">${escapeHtml(kicker)}</p><h1>${escapeHtml(title)}</h1><p>${escapeHtml(copy)}</p></div>${action}</div>${content}`; }
  async function renderView(silent = false) {
    if (!state.user || !state.view) return; renderNav(); const root = $('#view-root'); if (!silent) root.innerHTML = '<div class="loading-state"><span><span class="spinner"></span> Loading workspace…</span></div>'; destroyCharts();
    try {
      if (state.view === 'agent') return await renderWorkspaceViewWithMotion(renderAgent(root), root);
      if (state.view === 'orders') return await renderWorkspaceViewWithMotion(renderOrders(root), root);
      if (state.view === 'customers') return await renderWorkspaceViewWithMotion(renderCustomers(root), root);
      if (state.view === 'products' || state.view === 'inventory') return await renderWorkspaceViewWithMotion(renderProducts(root), root);
      if (state.view === 'approvals') return await renderWorkspaceViewWithMotion(renderApprovals(root), root);
      if (state.view === 'warehouse') return await renderWorkspaceViewWithMotion(renderWarehouse(root), root);
      if (state.view === 'returns') return await renderWorkspaceViewWithMotion(renderReturns(root), root);
      if (state.view === 'feedback') return await renderWorkspaceViewWithMotion(renderFeedback(root), root);
      if (state.view === 'manager' || state.view === 'office-analytics') return await renderWorkspaceViewWithMotion(renderManager(root), root);
      if (state.view === 'admin') return await renderWorkspaceViewWithMotion(renderAdmin(root), root);
    } catch (error) { root.innerHTML = `<div class="page-intro"><div><p class="page-kicker">Workspace error</p><h1>Couldn’t load this view.</h1><p>${escapeHtml(error.message)}</p></div><button class="icon-button refresh-button" type="button" data-refresh-view="true" aria-label="Retry loading this view" title="Retry loading this view"><svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17"><path d="M20 7v5h-5M4 17v-5h5M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg></button></div>`; if (!silent) showToast(error.message, 'error'); }
  }

  function customerOptions(customers) { return `<option value="">Select a customer</option>${customers.map((customer) => { const eligible = Boolean(customer.email && customer.email.trim()); return `<option value="${customer.id}" ${eligible ? '' : 'disabled'} ${state.orderCustomerId === customer.id ? 'selected' : ''}>${escapeHtml(customer.name)}${customer.customer_type ? ` · ${escapeHtml(customer.customer_type)}` : ''}${eligible ? ` · ${escapeHtml(customer.email)}` : ' · Unavailable: email required'}</option>`; }).join('')}`; }
  function customerEmailCueText(customer) { return customer?.email ? `Receipt ready · ${customer.email}` : customer ? 'Unavailable: this account needs an email. Ask Office to update it or create a customer with an email.' : 'Choose an active customer with an email. Accounts without one are unavailable for new orders.'; }
  function selectedProductMarkup(product) { return product ? `<div class="selected-product">${productThumb(product, true)}<div class="selected-product-copy"><strong>${escapeHtml(product.name)}</strong><span>${escapeHtml(product.sku)} · ${number(product.available)} available · ${money(product.unit_price_cents)}</span></div><button class="button button-ghost button-compact" type="button" data-open-product-picker="true">Change</button></div>` : '<button class="selected-product" id="selected-product" type="button" data-open-product-picker="true"><span class="product-art">+</span><span class="selected-product-copy"><strong>Choose a product</strong><span>Browse the catalog with availability and unit details.</span></span></button>'; }
  async function renderAgent(root) {
    setBreadcrumb('Order desk');
    const [productsResponse, customersResponse, ordersResponse] = await Promise.all([api('/products?limit=100&is_active=true'), api('/customers?limit=100'), api('/orders?limit=8')]);
    const products = productsResponse.value.filter((product) => product.is_active); const customers = customersResponse.value; state.cachedProducts = products; state.cachedCustomers = customers;
    root.innerHTML = shell('Order desk', 'Sales / order entry', 'Build a customer order with live stock context, a clear total, and a ready-to-share receipt.', `<div class="order-desk-layout"><section class="panel order-builder-panel"><div class="panel-head"><div><h2 class="panel-title">Build an order</h2><p class="panel-subtitle">Reservation happens when you submit.</p></div><span class="status-badge status-approved">LIVE STOCK</span></div><div class="panel-body"><div class="order-step-list"><div class="order-step"><span>01</span><div><strong>Choose the customer</strong><p>Use an existing account or create one with a valid email.</p></div></div><div class="order-step"><span>02</span><div><strong>Add products</strong><p>Availability is checked before every reservation.</p></div></div><div class="order-step"><span>03</span><div><strong>Review and submit</strong><p>Alpen reserves stock and starts the approval path.</p></div></div></div><form id="order-form" class="form-grid" novalidate><div class="field full customer-picker"><div class="field"><label class="field-label" for="order-customer">Customer <span aria-hidden="true">*</span></label><select id="order-customer" required>${customerOptions(customers)}</select><small id="customer-email-cue" class="customer-email-cue">${escapeHtml(customerEmailCueText(customers.find((customer) => state.orderCustomerId === customer.id)))}</small></div><button class="button button-secondary" type="button" data-open-customer-modal="true">+ New customer</button></div><div class="field full"><label class="field-label">Product <span aria-hidden="true">*</span></label><div id="selected-product-holder">${selectedProductMarkup(state.selectedProduct)}</div><p id="availability-cue" class="availability">${state.selectedProduct ? `Available now <strong>${number(state.selectedProduct.available)}</strong> · reserved ${number(state.selectedProduct.reserved)}` : 'Choose a product to see availability.'}</p></div><div class="field"><label class="field-label" for="order-qty">Quantity <span aria-hidden="true">*</span></label><input id="order-qty" type="number" min="1" step="1" value="1"><span class="availability">Cases / packs / bottles</span></div><div class="field"><label class="field-label">Line action</label><button class="button button-secondary button-block" type="button" data-add-line="true">Add to order <span aria-hidden="true">+</span></button></div><div class="field full"><label class="field-label" for="order-notes">Notes <span class="sub-cell" style="display:inline">optional</span></label><textarea id="order-notes" rows="2" placeholder="Delivery timing or customer notes"></textarea></div><div class="field full"><div id="cart-lines" class="cart-lines"></div><div class="order-summary"><span class="order-total-label">Order total</span><strong id="order-total" class="order-total">₱0</strong></div></div><div class="field full order-submit-row"><div><p id="order-error" class="form-error" role="alert"></p></div><button id="order-submit" class="button button-primary" type="submit">Review & submit <span aria-hidden="true">→</span></button></div></form></div></section><section class="panel recent-order-panel"><div class="panel-head"><div><h2 class="panel-title">Recent orders</h2><p class="panel-subtitle">Click a row to inspect the order lifecycle.</p></div><button class="button button-secondary button-compact" data-view="orders" type="button">View all</button></div><div class="orders-table-wrap">${orderTable(ordersResponse.value, true)}</div></section></div>`);
    wireAgentForm(products, customers); renderCart(products);
  }
  function wireAgentForm(products, customers) {
    $('#order-customer').addEventListener('change', (event) => { state.orderCustomerId = Number(event.target.value) || null; const customer = customers.find((item) => item.id === state.orderCustomerId); const cue = $('#customer-email-cue'); if (cue) cue.textContent = customerEmailCueText(customer); });
    $('#order-form').addEventListener('submit', async (event) => { event.preventDefault(); const customerId = Number($('#order-customer').value); const customer = customers.find((item) => item.id === customerId); if (!customerId || !state.orderItems.length) { $('#order-error').textContent = 'Choose a customer and add at least one product line.'; return; } if (!customer?.email) { $('#order-error').textContent = 'This customer needs an email address before the order can be submitted.'; return; } const button = event.submitter; button.disabled = true; $('#order-error').textContent = '';
      try { const result = await api('/orders', { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: { customer_id: customerId, channel: 'WEB', notes: $('#order-notes').value.trim() || undefined, items: state.orderItems.map((item) => ({ product_id: item.product_id, qty: item.qty })) } }); const receipt = result.value; state.orderItems = []; state.selectedProduct = null; state.orderCustomerId = null; await renderAgent($('#view-root')); openReceipt(receipt); showToast(`Order ${receipt.order_no} submitted`, 'success'); }
      catch (error) { $('#order-error').textContent = error.payload?.error?.details?.lines ? `${error.message} Check the availability cues and adjust quantities.` : error.message; }
      finally { button.disabled = false; }
    });
  }
  function renderCart(products) { const container = $('#cart-lines'); if (!container) return; if (!state.orderItems.length) { container.innerHTML = '<div class="empty-state"><strong>Your order is empty</strong>Add a product to start the order.</div>'; $('#order-total').textContent = '₱0'; return; } container.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Product</th><th>Qty</th><th class="text-right">Line total</th><th></th></tr></thead><tbody>${state.orderItems.map((item, index) => `<tr><td class="strong-cell">${escapeHtml(item.name)}<span class="sub-cell">${number(item.available)} available</span></td><td>${item.qty}</td><td class="text-right">${money(item.qty * item.unit_price_cents)}</td><td class="text-right"><button type="button" class="icon-button" data-remove-line="${index}" aria-label="Remove ${escapeHtml(item.name)}">×</button></td></tr>`).join('')}</tbody></table></div>`; $('#order-total').textContent = money(state.orderItems.reduce((sum, item) => sum + item.qty * item.unit_price_cents, 0)); }

  function orderTable(orders = [], showCancel = false) { if (!orders.length) return '<div class="empty-state"><strong>No orders found</strong>Orders will appear here as teams move them forward.</div>'; return `<table><thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th><th>Submitted</th>${showCancel ? '<th></th>' : ''}</tr></thead><tbody>${orders.map((order) => `<tr data-order-detail="${order.id}"><td class="strong-cell">${escapeHtml(order.order_no)}<span class="sub-cell">#${order.id}${order.agent_name ? ` · ${escapeHtml(order.agent_name)}` : ''}</span></td><td>${escapeHtml(order.customer_name || order.customer?.name)}</td><td>${statusBadge(order.status)}</td><td>${money(order.total_cents)}</td><td>${dateTime(order.submitted_at)}</td>${showCancel ? `<td class="text-right">${['APPROVED', 'PENDING_APPROVAL', 'ON_HOLD'].includes(order.status) ? `<button class="button button-danger button-compact" data-cancel-order="${order.id}" type="button">Cancel</button>` : ''}</td>` : ''}</tr>`).join('')}</tbody></table>`; }
  const ORDER_STATUS_FILTERS = ['SUBMITTED', 'PENDING_APPROVAL', 'ON_HOLD', 'APPROVED', 'PICKING', 'FULFILLED', 'PARTIALLY_RETURNED', 'RETURNED', 'CANCELLED', 'REJECTED'];
  async function renderOrders(root) {
    setBreadcrumb(state.user.role === 'AGENT' ? 'My orders' : 'Orders');
    const orders = await api('/orders?limit=100');
    const allOrders = orders.value;
    const canCancelOrders = ['AGENT', 'OFFICE', 'MANAGER', 'ADMIN'].includes(state.user.role);
    root.innerHTML = shell(state.user.role === 'AGENT' ? 'My orders' : 'Orders', 'Order management / lifecycle', 'Searchable order history with status, customer, value, and detail context.', `
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${state.user.role === 'AGENT' ? 'My submitted orders' : 'All orders'}</h2>
            <p id="orders-count" class="panel-subtitle">${number(allOrders.length)} orders in the current view.</p>
          </div>
          <div class="toolbar-actions">${canAccessView('agent') ? '<button class="button button-secondary button-compact" data-view="agent" type="button">Create order</button>' : ''}</div>
        </div>
        <div class="toolbar orders-filter-bar">
          <input id="orders-filter-search" class="search-input" type="search" placeholder="Search order number or customer" aria-label="Search orders">
          <select id="orders-filter-status" aria-label="Filter by order status">
            <option value="">All statuses</option>
            ${ORDER_STATUS_FILTERS.map((status) => `<option value="${status}">${statusLabel(status)}</option>`).join('')}
          </select>
          <button id="orders-filter-clear" class="button button-ghost button-compact" type="button">Clear filters</button>
        </div>
        <div id="orders-table" class="orders-table-wrap">${orderTable(allOrders, canCancelOrders)}</div>
      </section>`);
    const refresh = () => {
      const query = $('#orders-filter-search').value.trim().toLowerCase();
      const status = $('#orders-filter-status').value;
      const filtered = allOrders.filter((order) => {
        const customer = order.customer_name || order.customer?.name || '';
        const matchesSearch = !query || `${order.order_no || ''} ${customer}`.toLowerCase().includes(query);
        return (!status || order.status === status) && matchesSearch;
      });
      $('#orders-count').textContent = `${number(filtered.length)} of ${number(allOrders.length)} orders shown`;
      $('#orders-table').innerHTML = filtered.length || (!query && !status)
        ? orderTable(filtered, canCancelOrders)
        : '<div class="empty-state"><strong>No orders match these filters</strong>Adjust the search or status, or clear the filters to see all orders.</div>';
    };
    $('#orders-filter-search').addEventListener('input', refresh);
    $('#orders-filter-status').addEventListener('change', refresh);
    $('#orders-filter-clear').addEventListener('click', () => {
      $('#orders-filter-search').value = '';
      $('#orders-filter-status').value = '';
      refresh();
    });
  }

  async function renderCustomers(root) { setBreadcrumb('Customers'); const customers = await api('/customers?limit=100'); state.cachedCustomers = customers.value; const canEditCustomer = ['OFFICE', 'ADMIN'].includes(state.user.role); root.innerHTML = shell('Customer directory', 'Sales / customer relationships', 'Keep customer identity flexible as the business grows beyond the demo accounts.', `<section class="panel"><div class="panel-head"><div><h2 class="panel-title">Customers</h2><p class="panel-subtitle">${number(customers.value.length)} active accounts.</p></div><button class="button button-primary button-compact" data-open-customer-modal="true">+ Add customer</button></div><div class="orders-table-wrap"><table><thead><tr><th>Customer</th><th>Email</th><th>Type</th><th>Contact</th><th>Address</th><th></th></tr></thead><tbody>${customers.value.map((customer) => `<tr><td class="strong-cell">${escapeHtml(customer.name)}<span class="sub-cell">#${customer.id}</span></td><td class="${customer.email ? '' : 'customer-email-missing'}">${escapeHtml(customer.email || 'Email needed')}</td><td>${escapeHtml(customer.customer_type || '—')}</td><td>${escapeHtml(customer.contact_no || '—')}</td><td>${escapeHtml(customer.address || '—')}</td><td class="text-right"><button class="button button-secondary button-compact" data-customer-detail="${customer.id}" type="button">View</button>${canEditCustomer ? ` <button class="button button-ghost button-compact" data-edit-customer="${customer.id}" type="button">Edit</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section>`); }

  async function renderProducts(root) {
    const isInventory = state.view === 'inventory';
    const canManage = !isInventory && canManageProducts();
    const canEdit = !isInventory && canEditProducts();
    setBreadcrumb(isInventory ? 'Inventory' : 'Product catalog');
    let products = (await api('/products?is_active=true&limit=100')).value;
    state.cachedProducts = products;
    root.innerHTML = shell(
      isInventory ? 'Inventory signal' : 'Product catalog',
      isInventory ? 'Warehouse / stock context' : 'Catalog / availability',
      'Browse products with availability, reserved stock, reorder levels, and pricing before the next handoff.',
      `<div class="toolbar product-toolbar"><div class="toolbar-actions product-search-action"><input class="search-input" id="product-search" type="search" placeholder="Search products or SKU" aria-label="Search products"></div><div class="toolbar-actions product-toolbar-actions">${canManage ? '<label class="product-archive-filter"><input id="show-archived-products" type="checkbox"> Show archived</label><button class="button button-primary button-compact" data-open-product-modal="true" type="button">+ Add product</button>' : ''}<span id="product-count" class="status-badge">${number(products.length)} products</span>${canAccessView('agent') ? '<button class="button button-secondary button-compact" data-view="agent" type="button">Build an order</button>' : ''}</div></div><div id="product-grid" class="product-grid">${products.map((product) => productCard(product, canManage, canEdit)).join('')}</div>`,
    );
    const updateGrid = () => {
      const query = $('#product-search').value.trim().toLowerCase();
      const visible = products.filter((product) => `${product.name} ${product.sku} ${product.category || ''}`.toLowerCase().includes(query));
      $('#product-count').textContent = `${number(products.length)} products`;
      $('#product-grid').innerHTML = visible.map((product) => productCard(product, canManage, canEdit)).join('')
        || `<div class="empty-state"><strong>${query ? 'No matching products' : 'No products yet'}</strong>${query ? 'Try a different name, SKU, or category.' : 'Add a product to get the catalog started.'}</div>`;
    };
    $('#product-search').addEventListener('input', updateGrid);
    $('#show-archived-products')?.addEventListener('change', async (event) => {
      const active = (await api('/products?is_active=true&limit=100')).value;
      const archived = event.target.checked ? (await api('/products?is_active=false&limit=100')).value : [];
      products = [...active, ...archived];
      state.cachedProducts = products;
      updateGrid();
    });
  }

  function productCard(product, canManage = false, canEdit = false) {
    const edit = canEdit ? `<button class="button button-secondary button-compact" type="button" data-edit-product="${product.id}">Edit</button>` : '';
    const archive = canManage ? `<button class="button ${product.is_active ? 'button-danger' : 'button-secondary'} button-compact" type="button" data-set-product-active="${product.id}" data-next-active="${!product.is_active}">${product.is_active ? 'Archive product' : 'Restore product'}</button>` : '';
    return `<article class="product-card${product.is_active ? '' : ' is-archived'}" data-product-detail="${product.id}">${productThumb(product)}<h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.sku)} · ${escapeHtml(product.unit)} · ${escapeHtml(product.category || 'Uncategorized')}</p><div class="product-card-footer"><span class="product-price">${money(product.unit_price_cents)}</span><span class="status-badge ${product.is_active ? (product.is_below_reorder ? 'status-low_stock' : 'status-approved') : 'status-inactive'}">${product.is_active ? `${number(product.available)} available` : 'Archived'}</span></div>${edit || archive ? `<div class="product-card-actions">${edit}${archive}</div>` : ''}</article>`;
  }

  async function renderApprovals(root) {
    setBreadcrumb('Approval queue');
    let approvals = await api(`/approvals?page=${state.approvalPage}`);
    const pageCount = Math.max(1, Math.ceil(approvals.meta.total / approvals.meta.limit));
    if (state.approvalPage > pageCount) {
      state.approvalPage = pageCount;
      approvals = await api(`/approvals?page=${state.approvalPage}`);
    }
    const rows = approvals.value.map((approval) => `
      <tr data-order-detail="${approval.order_id}">
        <td class="strong-cell">${escapeHtml(approval.order_no)}<span class="sub-cell">#${approval.order_id}</span></td>
        <td>${escapeHtml(approval.customer_name)}</td>
        <td>${statusBadge(approval.status === 'PENDING' ? 'PENDING_APPROVAL' : approval.status)}</td>
        <td>${approval.reasons.map((reason) => statusBadge(reason)).join(' ')}</td>
        <td class="${approval.is_aging ? 'low-stock' : ''}">${approval.age_hours}h</td>
        <td>${money(approval.total_cents)}</td>
        <td><div class="inline-actions">
          <button class="button button-success button-compact" data-approval-action="approve" data-approval-id="${approval.id}" type="button">Approve</button>
          ${approval.status === 'PENDING' ? `<button class="button button-warning button-compact" data-approval-action="hold" data-approval-id="${approval.id}" type="button">Hold</button>` : ''}
          <button class="button button-danger button-compact" data-approval-action="reject" data-approval-id="${approval.id}" type="button">Reject</button>
        </div></td>
      </tr>`).join('');

    root.innerHTML = shell('Approval queue', 'Office / exception triage', 'Review orders that need a decision.', `
      <section class="panel">
        <div class="panel-head"><div>
          <h2 id="approval-queue-title" class="panel-title" tabindex="-1">Open approvals</h2>
          <p class="panel-subtitle">${number(approvals.meta.total)} open · Held orders keep their stock reservations.</p>
        </div></div>
        ${rows ? `<div class="table-wrap"><table>
          <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Reason</th><th>Age</th><th>Value</th><th>Actions</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>` : '<div class="panel-body"><div class="empty-state"><strong>Queue clear</strong>No open approvals need your attention.</div></div>'}
        ${pageCount > 1 ? `<nav class="toolbar" aria-label="Approval queue pages">
          <button class="button button-secondary button-compact" type="button" data-approval-page="${state.approvalPage - 1}" ${state.approvalPage === 1 ? 'disabled' : ''}>Previous</button>
          <span>Page ${state.approvalPage} of ${pageCount}</span>
          <button class="button button-secondary button-compact" type="button" data-approval-page="${state.approvalPage + 1}" ${state.approvalPage >= pageCount ? 'disabled' : ''}>Next</button>
        </nav>` : ''}
      </section>`);

    $$('[data-approval-page]', root).forEach((button) => button.addEventListener('click', async () => {
      state.approvalPage = Number(button.dataset.approvalPage);
      await renderView();
      $('#approval-queue-title')?.focus();
    }));
  }

  const PICK_LIST_PAGE_SIZE = 6;
  const PICK_LIST_FETCH_SIZE = 100;
  const PICK_LIST_COLUMNS = [
    { title: 'To pick', status: 'GENERATED' },
    { title: 'Packed', status: 'PACKED' },
    { title: 'Dispatched', status: 'DISPATCHED' },
  ];

  function canOperateFulfillment() { return ['WAREHOUSE', 'ADMIN'].includes(state.user?.role); }

  function fetchPickListPage(status, page = 1, limit = PICK_LIST_PAGE_SIZE) {
    return api(`/pick-lists?status=${status}&limit=${limit}&page=${page}`);
  }

  function pickListCard(list, status) {
    const canOperate = canOperateFulfillment();
    const pack = canOperate && status === 'GENERATED'
      ? `<button class="button button-secondary button-compact" data-pack-list="${list.id}" type="button">Mark packed</button>` : '';
    const dispatch = canOperate && status === 'PACKED'
      ? `<button class="button button-primary button-compact" data-dispatch-order="${list.order_id}" type="button">Dispatch order</button>` : '';
    return `<div class="board-card" data-pick-list-id="${list.id}"><strong>${escapeHtml(list.order_no)}</strong><span>${escapeHtml(list.customer_name)} · ${statusBadge(list.status)}</span>${pack}${dispatch}<button class="button button-ghost button-compact" data-order-detail="${list.order_id}" type="button">View order</button></div>`;
  }

  function boardColumn({ title, status }, { value: lists, meta: { total } }) {
    const cards = lists.map((list) => pickListCard(list, status)).join('');
    const remaining = total - lists.length;
    const disclosureId = `pick-list-expanded-${status.toLowerCase()}`;
    const more = remaining > 0
      ? `<div class="pick-list-expanded" id="${disclosureId}" hidden></div><button class="board-more" type="button" data-pick-list-expand data-pick-list-remaining="${remaining}" aria-controls="${disclosureId}" aria-expanded="false" aria-label="Show all ${number(total)} ${title} pick lists">See more (${number(remaining)})</button>` : '';
    return `<div class="board-column" data-pick-list-column="${status}"><div class="board-column-head"><span>${title}</span><span>${number(total)}</span></div><div class="pick-list-cards">${cards || '<div class="empty-state">Nothing here.</div>'}</div>${more}</div>`;
  }

  async function togglePickListExpansion(button) {
    const column = button.closest('[data-pick-list-column]');
    const status = column?.dataset.pickListColumn;
    const expanded = column?.querySelector('.pick-list-expanded');
    if (!column || !expanded || !status || state.view !== 'warehouse') return;

    if (button.getAttribute('aria-expanded') === 'true') {
      expanded.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      button.textContent = `See more (${number(button.dataset.pickListRemaining)})`;
      return;
    }

    if (expanded.dataset.loaded !== 'true') {
      button.disabled = true;
      button.textContent = 'Loading all pick lists…';
      const visibleIds = new Set($$('.board-card[data-pick-list-id]', column).map((card) => card.dataset.pickListId));
      const allLists = [];
      let page = 1;
      let result;
      try {
        do {
          result = await fetchPickListPage(status, page, PICK_LIST_FETCH_SIZE);
          allLists.push(...result.value);
          page += 1;
        } while (allLists.length < result.meta.total && result.value.length > 0);
        if (!column.isConnected) return;
        expanded.innerHTML = allLists
          .filter((list) => !visibleIds.has(String(list.id)))
          .map((list) => pickListCard(list, status))
          .join('');
        expanded.dataset.loaded = 'true';
      } catch (error) {
        if (column.isConnected) showToast(error.message, 'error');
        return;
      } finally {
        button.disabled = false;
      }
    }

    if (!column.isConnected) return;
    expanded.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.textContent = 'Show less';
  }

  function feedbackBoardColumn(cases) { const visible = cases.slice(0, 6); const more = cases.length - visible.length; return `<div class="board-column"><div class="board-column-head"><span>Issues / returns</span><span>${number(cases.length)}</span></div>${visible.length ? visible.map((item) => `<div class="board-card" data-feedback-detail="${item.id}"><strong>${escapeHtml(statusLabel(item.case_type))}</strong><span>${escapeHtml(item.customer_name || 'No customer')} · ${statusBadge(item.status)}</span><span class="sub-cell">${escapeHtml(item.description)}</span></div>`).join('') : '<div class="empty-state">Nothing here.</div>'}${more > 0 ? '<button class="board-more" type="button" data-view="feedback">See more</button>' : ''}</div>`; }
  async function fetchApprovedOrders() {
    const orders = [];
    let page = 1;
    let result;
    do {
      result = await api(`/orders?status=APPROVED&limit=${PICK_LIST_FETCH_SIZE}&page=${page}`);
      orders.push(...result.value);
      page += 1;
    } while (orders.length < result.meta.total && result.value.length > 0);
    return orders;
  }
  function readyForPickingColumn(orders) {
    const cards = orders.map((order) => `<div class="board-card"><strong>${escapeHtml(order.order_no)}</strong><span>${escapeHtml(order.customer_name)} · ${statusBadge(order.status)}</span>${canOperateFulfillment() ? `<button class="button button-secondary button-compact" data-generate-pick-list="${order.id}" type="button">Generate pick list</button>` : ''}<button class="button button-ghost button-compact" data-order-detail="${order.id}" type="button">View order</button></div>`).join('');
    return `<div class="board-column"><div class="board-column-head"><span>Ready for picking</span><span>${number(orders.length)}</span></div>${cards || '<div class="empty-state">No approved orders are waiting for a pick list.</div>'}</div>`;
  }
  async function renderWarehouse(root) {
    setBreadcrumb('Fulfillment board');
    const [cases, readyOrders, ...pages] = await Promise.all([
      api('/feedback-cases?limit=8'),
      fetchApprovedOrders(),
      ...PICK_LIST_COLUMNS.map(({ status }) => fetchPickListPage(status)),
    ]);
    state.feedbackCases = cases.value;
    const [generated, packed, dispatched] = pages;
    const totalLists = pages.reduce((total, result) => total + result.meta.total, 0);
    root.innerHTML = shell('Fulfillment board', 'Warehouse / pick, pack, dispatch', 'Move approved reservations through the floor while keeping returns and product issues visible.', `<div class="grid grid-4"><article class="metric-card" data-view="warehouse"><span class="metric-label">To pick</span><strong class="metric-value">${number(generated.meta.total)}</strong><span class="metric-foot">Generated pick lists</span></article><article class="metric-card"><span class="metric-label">Packed</span><strong class="metric-value">${number(packed.meta.total)}</strong><span class="metric-foot">Ready to dispatch</span></article><article class="metric-card"><span class="metric-label">Dispatched</span><strong class="metric-value">${number(dispatched.meta.total)}</strong><span class="metric-foot">Pick lists completed</span></article><article class="metric-card" data-view="feedback"><span class="metric-label">Open issues</span><strong class="metric-value">${number(cases.value.filter((item) => ['OPEN', 'IN_PROGRESS'].includes(item.status)).length)}</strong><span class="metric-foot">Customer and product cases</span></article></div><section class="panel" style="margin-top:16px"><div class="panel-head"><div><h2 class="panel-title">Warehouse flow</h2><p class="panel-subtitle">Use the order detail drawer when the handoff needs more context.</p></div><span class="status-badge">${number(totalLists)} total lists</span></div><div class="panel-body"><div class="board">${readyForPickingColumn(readyOrders)}${PICK_LIST_COLUMNS.map((column, index) => boardColumn(column, pages[index])).join('')}${feedbackBoardColumn(cases.value)}</div></div></section><div class="grid grid-2" style="margin-top:16px">${canOperateFulfillment() ? `<section class="panel"><div class="panel-head"><div><h2 class="panel-title">Record a return</h2><p class="panel-subtitle">Restock only lines marked safe to return.</p></div><span class="status-badge">M5</span></div><div class="panel-body"><form id="return-lookup" class="toolbar" novalidate><input id="return-order-id" class="search-field" type="number" min="1" placeholder="Order ID" aria-label="Fulfilled order ID"><button class="button button-secondary" type="submit">Load fulfilled order</button></form><div id="return-builder"><div class="notice">Enter a fulfilled order ID to review returnable lines.</div></div></div></section>` : ''}<section class="panel"><div class="panel-head"><div><h2 class="panel-title">Product issues</h2><p class="panel-subtitle">Complaints become traceable cases instead of unexplained alerts.</p></div><button class="button button-primary button-compact" data-open-feedback-modal="true">+ New issue</button></div><div class="panel-body">${feedbackList(cases.value.slice(0, 5))}</div></section></div>`);
    $('#return-lookup')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      await loadReturnOrder($('#return-order-id').value);
    });
  }

  async function renderReturns(root) { setBreadcrumb('Returns desk'); root.innerHTML = shell('Returns desk', 'Warehouse / reverse logistics', 'Review fulfilled orders, record returned quantities, and decide which items are safe to restock.', `<section class="panel returns-panel"><div class="panel-head"><div><h2 class="panel-title">Record a return</h2><p class="panel-subtitle">Only fulfilled orders can receive returns. Restock is opt-in per line.</p></div><span class="status-badge">M5</span></div><div class="panel-body"><form id="return-lookup" class="toolbar" novalidate><input id="return-order-id" class="search-field" type="number" min="1" placeholder="Enter order ID" aria-label="Fulfilled order ID"><button class="button button-secondary" type="submit">Load fulfilled order</button></form><div id="return-builder"><div class="notice">Start with a fulfilled order ID to review its returnable lines.</div></div></div></section>`); $('#return-lookup').addEventListener('submit', async (event) => { event.preventDefault(); await loadReturnOrder($('#return-order-id').value); }); }
  function feedbackList(cases) { if (!cases?.length) return '<div class="empty-state"><strong>No issues reported</strong>New complaints, damaged goods, and discrepancies will appear here.</div>'; return `<div class="actions-list">${cases.map((item) => `<div class="action-row" data-feedback-detail="${item.id}"><span class="action-rank severity-${item.priority.toLowerCase()}">!</span><div class="action-copy"><strong>${escapeHtml(item.description)}</strong><span>${escapeHtml(item.customer_name || 'No customer')} · ${escapeHtml(statusLabel(item.case_type))} · ${statusBadge(item.status)}</span></div><span class="severity severity-${item.priority.toLowerCase()}">${escapeHtml(statusLabel(item.priority))}</span></div>`).join('')}</div>`; }
  function feedbackCasesTable(cases, emptyTitle, emptyMessage) { if (!cases.length) return `<div class="panel-body"><div class="empty-state"><strong>${escapeHtml(emptyTitle)}</strong>${escapeHtml(emptyMessage)}</div></div>`; return `<div class="orders-table-wrap"><table><thead><tr><th>Case</th><th>Customer</th><th>Order</th><th>Product</th><th>Priority</th><th>Status</th><th>Owner</th></tr></thead><tbody>${cases.map((item) => `<tr data-feedback-detail="${item.id}"><td class="strong-cell">${escapeHtml(statusLabel(item.case_type))}<span class="sub-cell">${escapeHtml(item.description)}</span></td><td>${escapeHtml(item.customer_name || '—')}</td><td>${escapeHtml(item.order_no || '—')}</td><td>${escapeHtml(item.product_name || '—')}</td><td><span class="severity severity-${item.priority.toLowerCase()}">${escapeHtml(statusLabel(item.priority))}</span></td><td>${statusBadge(item.status)}</td><td>${escapeHtml(item.assignee_name || 'Unassigned')}</td></tr>`).join('')}</tbody></table></div>`; }
  async function renderFeedback(root) {
    setBreadcrumb('Issues & feedback');
    const [openCases, historyCases] = await Promise.all([
      api('/feedback-cases?status=OPEN%2CIN_PROGRESS&limit=100'),
      api('/feedback-cases?status=RESOLVED%2CCLOSED&limit=100'),
    ]);
    state.feedbackCases = [...openCases.value, ...historyCases.value];
    root.innerHTML = shell('Issues & feedback', 'Operations / case handling', 'Give complaints, damaged goods, wrong items, and discrepancies an owner and a next action.', `
      <section class="panel">
        <div class="panel-head"><div><h2 class="panel-title">Open queue</h2><p class="panel-subtitle">${number(openCases.meta.total)} open or in-progress cases, sorted by urgency.</p></div><button class="button button-primary button-compact" data-open-feedback-modal="true">+ New case</button></div>
        ${feedbackCasesTable(openCases.value, 'No open issues', 'New complaints, damaged goods, and discrepancies will appear here.')}
      </section>
      <section class="panel" style="margin-top:16px">
        <div class="panel-head"><div><h2 class="panel-title">Issue history</h2><p class="panel-subtitle">${number(historyCases.meta.total)} resolved or closed cases.</p></div></div>
        ${feedbackCasesTable(historyCases.value, 'No issue history', 'Resolved and closed cases will remain available here.')}
      </section>`);
  }

  async function loadReturnOrder(orderId) { if (!orderId) return showToast('Enter an order ID first.', 'error'); try { const result = await api(`/orders/${Number(orderId)}`); if (!['FULFILLED', 'PARTIALLY_RETURNED'].includes(result.value.status)) throw new Error('Only fulfilled orders can receive returns.'); state.returnOrder = result.value; $('#return-builder').innerHTML = `<form id="return-form" data-return-order="${result.value.id}" novalidate><div class="notice"><strong>${escapeHtml(result.value.order_no)}</strong> · ${escapeHtml(result.value.customer.name)} · ${statusBadge(result.value.status)}</div><div class="orders-table-wrap" style="margin-top:12px"><table><thead><tr><th>Product</th><th>Dispatched</th><th>Return qty</th><th>Reason</th><th>Restock?</th></tr></thead><tbody>${result.value.items.map((item) => `<tr><td class="strong-cell">${escapeHtml(item.name)}<span class="sub-cell">line #${item.id}</span></td><td>${item.qty}</td><td><input aria-label="Return quantity for ${escapeHtml(item.name)}" data-return-qty="${item.id}" type="number" min="0" max="${item.qty}" value="0" style="width:82px"></td><td><select data-return-reason="${item.id}" aria-label="Return reason for ${escapeHtml(item.name)}"><option value="DAMAGED">Damaged</option><option value="EXPIRED">Expired</option><option value="WRONG_ITEM">Wrong item</option><option value="CUSTOMER_REFUSED">Customer refused</option><option value="OVERDELIVERED">Over-delivered</option><option value="OTHER">Other</option></select></td><td><input data-return-restock="${item.id}" type="checkbox" aria-label="Restock ${escapeHtml(item.name)}"></td></tr>`).join('')}</tbody></table></div><p id="return-error" class="form-error" role="alert"></p><button class="button button-primary button-block" type="submit">Record return</button></form>`; } catch (error) { showToast(error.message, 'error'); } }
  async function submitReturn(event) { event.preventDefault(); const order = state.returnOrder; const items = order.items.map((item) => ({ order_item_id: item.id, qty: Number($(`[data-return-qty="${item.id}"]`).value), reason_code: $(`[data-return-reason="${item.id}"]`).value, is_restockable: $(`[data-return-restock="${item.id}"]`).checked })).filter((item) => item.qty > 0); if (!items.length) { $('#return-error').textContent = 'Add at least one returned unit.'; return; } try { await api(`/orders/${order.id}/returns`, { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: { note: 'Recorded in operations console', items } }); showToast('Return recorded and stock updated where restockable.', 'success'); await renderView(); } catch (error) { $('#return-error').textContent = error.message; } }

  function actionsList(actions) { if (!actions.length) return '<div class="empty-state"><strong>No urgent actions</strong>The operation is steady right now.</div>'; return `<div class="actions-list">${actions.slice(0, 8).map((action) => `<div class="action-row" data-view="${action.type.includes('APPROVAL') ? 'approvals' : action.type.includes('STOCK') ? 'products' : 'orders'}"><span class="action-rank severity-${action.severity.toLowerCase()}">${action.rank}</span><div class="action-copy"><strong>${escapeHtml(action.title)}</strong><span>${escapeHtml(action.detail)} · ${escapeHtml(statusLabel(action.type))}</span></div><span class="severity severity-${action.severity.toLowerCase()}">${escapeHtml(statusLabel(action.severity))}</span></div>`).join('')}</div>`; }
  function alertsList(alerts) { if (!alerts.length) return '<div class="empty-state"><strong>No active alerts</strong>No low-stock or aging-approval alerts are active.</div>'; return `<div class="actions-list">${alerts.slice(0, 8).map((alert) => `<div class="action-row" data-view="${alert.entity_type === 'PRODUCT' ? 'products' : alert.entity_type === 'ORDER' ? 'orders' : 'approvals'}"><span class="action-rank severity-${alert.severity.toLowerCase()}">!</span><div class="action-copy"><strong>${escapeHtml(alert.message)}</strong><span>${escapeHtml(statusLabel(alert.type))} · ${escapeHtml(statusLabel(alert.entity_type))} #${alert.entity_id}</span></div><span class="severity severity-${alert.severity.toLowerCase()}">${escapeHtml(statusLabel(alert.severity))}</span></div>`).join('')}</div>`; }
  function moversTable(rows) { if (!rows?.length) return '<div class="empty-state">No dispatched sales in the selected window.</div>'; return `<table><thead><tr><th>Product</th><th>Units</th><th>Revenue</th><th>Avg / day</th></tr></thead><tbody>${rows.map((row) => `<tr data-product-detail="${row.product_id}"><td class="strong-cell product-table-cell">${productThumb(row, true)}<span>${escapeHtml(row.name)}</span></td><td>${number(row.units)}</td><td>${money(row.revenue_cents)}</td><td>${row.avg_daily_units}</td></tr>`).join('')}</tbody></table>`; }
  async function renderManager(root) {
    setBreadcrumb(state.view === 'office-analytics' ? 'Analytics' : 'Command center');
    const [overview, movers, trend, abc, actions, alerts, feedback] = await Promise.all([
      api('/analytics/overview'),
      api('/analytics/movers?limit=5'),
      api('/analytics/sales-trend?granularity=day'),
      api('/analytics/abc'),
      api('/actions'),
      api('/alerts'),
      api('/feedback-cases?status=OPEN%2CIN_PROGRESS&limit=5'),
    ]);
    state.feedbackCases = feedback.value;
    const o = overview.value;
    root.innerHTML = shell(state.view === 'office-analytics' ? 'Operational analytics' : 'Command center', 'Business signal / decision support', 'Prioritized action first, then the context needed to understand demand, stock risk, and fulfillment health.', `<div class="grid grid-4"><article class="metric-card accent" data-view="orders"><span class="metric-label">Period revenue</span><strong class="metric-value">${money(o.revenue_cents.value)}</strong><span class="metric-foot ${o.revenue_cents.change_pct >= 0 ? 'positive' : 'negative'}">${o.revenue_cents.change_pct >= 0 ? '↑' : '↓'} ${Math.abs(o.revenue_cents.change_pct)}% vs previous period</span></article><article class="metric-card" data-view="orders"><span class="metric-label">Orders in period</span><strong class="metric-value">${number(o.orders_period)}</strong><span class="metric-foot">${number(o.orders_today)} dispatched today</span></article><article class="metric-card" data-view="approvals"><span class="metric-label">Pending approvals</span><strong class="metric-value">${number(o.pending_approvals)}</strong><span class="metric-foot ${o.aging_approvals ? 'negative' : ''}">${number(o.aging_approvals)} aging decision${o.aging_approvals === 1 ? '' : 's'}</span></article><article class="metric-card" data-view="products"><span class="metric-label">Lost demand</span><strong class="metric-value">${money(o.unmet_demand_value_cents.value)}</strong><span class="metric-foot">${number(o.low_stock_products)} products below reorder</span></article></div><div class="grid grid-2" style="margin-top:16px"><section class="panel"><div class="panel-head"><div><h2 class="panel-title">Sales trend</h2><p class="panel-subtitle">Net dispatched revenue / last 30 days</p></div><span class="caption">${dateOnly(trend.value.period.from)} — ${dateOnly(trend.value.period.to)}</span></div><div class="panel-body"><div class="chart-wrap"><canvas id="sales-chart" aria-label="Sales trend chart"></canvas></div><p class="sub-cell">Use the chart as a trend signal; exact values remain available in the table and tooltip.</p></div></section><section class="panel"><div class="panel-head"><div><h2 class="panel-title">ABC / Pareto</h2><p class="panel-subtitle">Revenue concentration by product</p></div><span class="caption">A ${abc.meta?.a_cutoff_pct || 80}%</span></div><div class="panel-body"><div class="chart-wrap"><canvas id="abc-chart" aria-label="ABC Pareto chart"></canvas></div></div></section></div><div class="grid grid-2" style="margin-top:16px"><section class="panel"><div class="panel-head"><div><h2 class="panel-title">Today's actions</h2><p class="panel-subtitle">Ranked by severity and value at stake.</p></div><span class="status-badge">${number(actions.value.length)} signals</span></div><div class="panel-body">${actionsList(actions.value)}</div></section><section class="panel"><div class="panel-head"><div><h2 class="panel-title">Live alerts</h2><p class="panel-subtitle">Computed from current stock and approval state.</p></div><span class="status-badge">${number(alerts.value.length)} active</span></div><div class="panel-body">${alertsList(alerts.value)}</div></section></div><div class="grid grid-2" style="margin-top:16px"><section class="panel"><div class="panel-head"><div><h2 class="panel-title">Fast movers</h2><p class="panel-subtitle">Click a product for stock context.</p></div></div><div class="table-wrap">${moversTable(movers.value.fast)}</div></section><section class="panel"><div class="panel-head"><div><h2 class="panel-title">Open issues</h2><p class="panel-subtitle">Open and in-progress complaints, damaged goods, and discrepancies.</p></div><button class="button button-secondary button-compact" data-view="feedback" type="button">Open queue</button></div><div class="panel-body">${feedbackList(feedback.value)}</div></section></div>`); renderCharts(trend.value, abc); }
  function renderCharts(trend, abcResponse) { if (!window.Chart) return; const muted = '#8caabd'; const grid = 'rgba(139, 185, 217, .14)'; const salesCanvas = $('#sales-chart'); const abcCanvas = $('#abc-chart'); if (salesCanvas) state.charts.push(new Chart(salesCanvas, { type: 'line', data: { labels: trend.rows.map((row) => row.date.slice(5)), datasets: [{ label: 'Revenue', data: trend.rows.map((row) => row.revenue_cents / 100), borderColor: '#8bb9d9', backgroundColor: 'rgba(139,185,217,.13)', fill: true, tension: .35, pointRadius: 2 }] }, options: chartOptions('PHP ', muted, grid) })); if (abcCanvas) state.charts.push(new Chart(abcCanvas, { type: 'doughnut', data: { labels: abcResponse.value.slice(0, 5).map((row) => row.name), datasets: [{ data: abcResponse.value.slice(0, 5).map((row) => row.revenue_cents), backgroundColor: ['#db2526', '#8bb9d9', '#a7d8f2', '#1c4c70', '#143d61'], borderColor: '#08233d', borderWidth: 3 }] }, options: { ...chartOptions('', muted, grid), cutout: '68%', plugins: { legend: { position: 'bottom', labels: { color: muted, boxWidth: 10, padding: 14, font: { size: 10 } } }, tooltip: { callbacks: { label: (context) => `${context.label}: ${money(context.raw)}` } } } } })); }
  function chartOptions(prefix, muted, grid) { return { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#0d2e4d', borderColor: '#8bb9d9', borderWidth: 1, titleColor: '#f4f9ff', bodyColor: '#c2d4e1', callbacks: { label: (context) => `${prefix}${number(Math.round(context.raw))}` } } }, scales: { x: { grid: { color: grid }, ticks: { color: muted, maxTicksLimit: 8, font: { size: 10 } } }, y: { grid: { color: grid }, ticks: { color: muted, font: { size: 10 }, callback: (value) => `${prefix}${number(value)}` } } } }; }
  function destroyCharts() { state.charts.forEach((chart) => chart.destroy()); state.charts = []; }

  async function renderAdmin(root) {
    setBreadcrumb('Admin console');
    const [users, signupRequests, products, audit, feedback, health] = await Promise.all([
      api('/users?limit=100'),
      api('/signup-requests?status=PENDING&limit=100'),
      api('/products?limit=100'),
      api('/audit-log?limit=8'),
      api('/feedback-cases?limit=5'),
      api('/health'),
    ]);
    const inactiveProducts = products.value.filter((product) => !product.is_active);
    const signupRows = signupRequests.value.length
      ? signupRequests.value.map((request) => `<tr>
          <td class="strong-cell">${escapeHtml(request.full_name)}<span class="sub-cell">${escapeHtml(request.username)}</span></td>
          <td>${dateTime(request.created_at)}</td>
          <td><select data-signup-role="${request.id}" aria-label="Assign role to ${escapeHtml(request.full_name)}"><option value="">Select a role</option>${roleOptionsMarkup()}</select></td>
          <td><div class="inline-actions"><button class="button button-success button-compact" type="button" data-approve-signup="${request.id}">Approve</button><button class="button button-danger button-compact" type="button" data-decline-signup="${request.id}" data-applicant="${escapeHtml(request.full_name)}">Decline</button></div></td>
        </tr>`).join('')
      : '<tr><td colspan="4">No sign-up requests are waiting for review.</td></tr>';
    const auditRows = audit.value.map((row) => `<tr><td class="strong-cell">${escapeHtml(row.action)}</td><td>${escapeHtml(row.entity_type)} #${row.entity_id || '—'}</td><td>${row.actor_user_id || 'System'}</td><td>${dateTime(row.created_at)}</td></tr>`).join('');
    const productRows = products.value.slice(0, 8).map((product) => `<tr data-product-detail="${product.id}"><td class="strong-cell">${escapeHtml(product.name)}<span class="sub-cell">${escapeHtml(product.sku)}</span></td><td>${number(product.available)}</td><td>${product.is_active ? '<span class="status-badge status-active">Active</span>' : '<span class="status-badge status-inactive">Inactive</span>'}</td></tr>`).join('') || '<tr><td colspan="3">No products in catalog.</td></tr>';
    const userRows = users.value.map((user) => `<tr><td class="strong-cell">${escapeHtml(user.full_name)}<span class="sub-cell">${escapeHtml(user.username)}</span></td><td>${escapeHtml(user.role)}</td><td>${user.is_active ? '<span class="status-badge status-active">Active</span>' : '<span class="status-badge status-disabled">Disabled</span>'}</td><td><div class="inline-actions"><button class="button button-secondary button-compact" type="button" data-edit-user="${user.id}" data-user-name="${escapeHtml(user.full_name)}" data-user-role="${escapeHtml(user.role)}">Edit</button><button class="button ${user.is_active ? 'button-danger' : 'button-secondary'} button-compact" type="button" data-toggle-user-active="${user.id}" data-next-active="${!user.is_active}" data-user-name="${escapeHtml(user.full_name)}">${user.is_active ? 'Disable access' : 'Enable access'}</button></div></td></tr>`).join('');
    root.innerHTML = shell(
      'Admin console',
      'Governance / system health',
      'Keep identities, catalog visibility, audit history, and operational health coherent without reaching into stock directly.',
      `<div class="grid grid-4">
        <article class="metric-card"><span class="metric-label">Users</span><strong class="metric-value">${number(users.value.length)}</strong><span class="metric-foot">Role-managed access</span></article>
        <article class="metric-card"><span class="metric-label">Inactive products</span><strong class="metric-value">${number(inactiveProducts.length)}</strong><span class="metric-foot">Catalog review queue</span></article>
        <article class="metric-card"><span class="metric-label">Open cases</span><strong class="metric-value">${number(feedback.value.filter((item) => ['OPEN', 'IN_PROGRESS'].includes(item.status)).length)}</strong><span class="metric-foot">Feedback and discrepancies</span></article>
        <article class="metric-card accent"><span class="metric-label">API status</span><strong class="metric-value">${escapeHtml(health.value.status.toUpperCase())}</strong><span class="metric-foot">Database connection healthy</span></article>
      </div>
      <section class="panel" style="margin-top:16px">
        <div class="panel-head"><div><h2 class="panel-title">Sign-up requests</h2><p class="panel-subtitle">Approval and role assignment take effect together.</p></div><span class="status-badge">${number(signupRequests.value.length)} pending</span></div>
        <div class="table-wrap"><table><thead><tr><th>Applicant</th><th>Requested</th><th>Assign role</th><th>Review</th></tr></thead><tbody>${signupRows}</tbody></table></div>
      </section>
      <div class="grid grid-2" style="margin-top:16px">
        <section class="panel"><div class="panel-head"><div><h2 class="panel-title">Users & roles</h2><p class="panel-subtitle">Edit profiles, roles, and workspace access.</p></div><div class="toolbar-actions"><span class="status-badge">${number(users.value.length)} users</span><button class="button button-primary button-compact" type="button" data-open-add-user="true">Add user</button></div></div><div class="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>${userRows}</tbody></table></div></section>
        <section class="panel"><div class="panel-head"><div><h2 class="panel-title">Catalog visibility</h2><p class="panel-subtitle">Manage catalog records without bypassing M2.</p></div><div class="toolbar-actions"><button class="button button-secondary button-compact" data-view="products" type="button">Open catalog</button><button class="button button-primary button-compact" data-open-product-modal="true" type="button">+ Add product</button></div></div><div class="table-wrap"><table><thead><tr><th>Product</th><th>Available</th><th>Status</th></tr></thead><tbody>${productRows}</tbody></table></div></section>
      </div>
      <section class="panel" style="margin-top:16px"><div class="panel-head"><div><h2 class="panel-title">Recent audit trail</h2><p class="panel-subtitle">Who / when / what, captured by the backend.</p></div><span class="status-badge">${number(audit.value.length)} recent</span></div><div class="table-wrap"><table><thead><tr><th>Action</th><th>Entity</th><th>Actor</th><th>When</th></tr></thead><tbody>${auditRows}</tbody></table></div></section>`,
    );
  }

  function openSignupDeclineModal(id, applicant) {
    openModal(
      'Decline signup request?',
      'This person will not be able to sign in with the requested account.',
      `<p>Decline the access request from <strong>${escapeHtml(applicant)}</strong>?</p>`,
      `<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-danger" type="button" data-confirm-decline-signup="${id}">Decline request</button>`,
    );
  }

  function openUserEditModal(id, fullName, role) {
    openModal(
      'Edit user',
      'Update the profile name or workspace role. Linked orders and audit history are retained.',
      `<form id="user-edit-form" data-user-id="${id}" novalidate>
        <div class="field"><label class="field-label" for="user-edit-name">Full name *</label><input id="user-edit-name" maxlength="150" required value="${escapeHtml(fullName)}" data-modal-autofocus></div>
        <div class="field" style="margin-top:14px"><label class="field-label" for="user-edit-role">Role *</label><select id="user-edit-role" required>${roleOptionsMarkup(role)}</select></div>
        <p id="user-edit-error" class="form-error" role="alert"></p>
      </form>`,
      '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="user-edit-form">Save changes</button>',
    );
  }

  function openAddUserModal() {
    openModal(
      'Add user',
      '',
      `<form id="add-user-form" class="form-grid">
        <div class="field"><label class="field-label" for="new-user-name">Full name</label><input id="new-user-name" name="full_name" required maxlength="150" data-modal-autofocus></div>
        <div class="field"><label class="field-label" for="new-user-username">Username</label><input id="new-user-username" name="username" required maxlength="100" autocomplete="off"></div>
        <div class="field"><label class="field-label" for="new-user-role">Role</label><select id="new-user-role" name="role" required><option value="">Select role</option>${roleOptionsMarkup()}</select></div>
        <div class="field"><label class="field-label" for="new-user-password">Password</label><input id="new-user-password" name="password" type="password" required minlength="8" maxlength="200" autocomplete="new-password"></div>
        <p class="form-error field full" role="alert"></p>
      </form>`,
      '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="add-user-form">Create user</button>',
    );
  }

  function openProfilePhotoModal() {
    openModal(
      'Manage profile photo',
      'Add or replace the photo used on your workspace avatar.',
      `<div id="profile-photo-preview" class="avatar profile-photo-preview" aria-hidden="true"></div>
        <form id="profile-photo-form" novalidate>
          <div class="field">
            <label class="field-label" for="profile-photo-file">Choose an image *</label>
            <input id="profile-photo-file" type="file" accept="image/jpeg,image/png,image/webp" required data-modal-autofocus>
            <p class="profile-photo-help">JPEG, PNG, or WebP. Maximum file size: 512 KB.</p>
          </div>
          <p id="profile-photo-error" class="form-error" role="alert"></p>
        </form>`,
      '<button class="button button-danger" type="button" data-remove-profile-photo="true">Remove photo</button><button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="profile-photo-form">Save photo</button>',
    );
    renderAvatar($('#profile-photo-preview'), state.user.profile_photo_data_url);
  }

  function openUserActiveModal(id, fullName, isActive) {
    const message = isActive
      ? 'This account will regain workspace access with its current role.'
      : 'This account will lose workspace access. Its orders and audit history will remain.';
    openModal(
      `${isActive ? 'Enable' : 'Disable'} user access?`,
      message,
      `<p>${isActive ? 'Restore' : 'Remove'} workspace access for <strong>${escapeHtml(fullName)}</strong>?</p>`,
      `<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button ${isActive ? 'button-primary' : 'button-danger'}" type="button" data-confirm-user-active="${id}" data-next-active="${isActive}">${isActive ? 'Enable access' : 'Disable access'}</button>`,
    );
  }

  function openModal(title, subtitle, body, actions = '', options = {}) { const modal = $('#modal-root'); modal.innerHTML = `<div class="modal-backdrop" data-close-modal="true"><section class="modal-card ${options.wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-head"><div><h2 id="modal-title">${escapeHtml(title)}</h2>${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}</div><button class="icon-button" type="button" data-close-modal="true" aria-label="Close dialog">×</button></div><div class="modal-body">${body}</div>${actions ? `<div class="modal-actions">${actions}</div>` : ''}</section></div>`; const focusable = modal.querySelector('[data-modal-autofocus]') || modal.querySelector('.modal-card button'); focusable?.focus(); }
  function closeModal() { $('#modal-root').innerHTML = ''; }
  function openProductPicker() { const products = state.cachedProducts.filter((product) => product.is_active); openModal('Choose a product', 'Search by product name, SKU, or category. Availability is derived from the stock ledger.', `<input id="product-picker-search" class="search-input" type="search" placeholder="Search catalog" aria-label="Search catalog"><div id="product-picker-grid" class="product-picker-grid" style="margin-top:14px">${products.map(productPickerCard).join('')}</div>`, '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button>', { wide: true }); }
  function productPickerCard(product) { return `<button class="product-picker-card" type="button" data-select-product="${product.id}">${productThumb(product)}<h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.sku)} · ${number(product.available)} available</p><p class="product-price">${money(product.unit_price_cents)}</p></button>`; }
  function openCustomerModal() { openModal('Add a customer', 'Customer email is required so a receipt can be prepared in one click.', '<form id="customer-form" class="form-grid" novalidate><div class="field full"><label class="field-label" for="customer-name">Customer name *</label><input id="customer-name" name="name" required maxlength="200" autocomplete="organization" data-modal-autofocus></div><div class="field full"><label class="field-label" for="customer-email">Customer email *</label><input id="customer-email" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="orders@customer.example"></div><div class="field"><label class="field-label" for="customer-type">Customer type</label><input id="customer-type" name="customer_type" maxlength="100" placeholder="Restaurant, cafe, minimart"></div><div class="field"><label class="field-label" for="customer-contact">Contact number</label><input id="customer-contact" name="contact_no" maxlength="50" type="tel" inputmode="tel" pattern="[0-9+()\\-\\s]{5,50}" placeholder="+63 917 000 0000"></div><div class="field full"><label class="field-label" for="customer-address">Address</label><textarea id="customer-address" name="address" rows="3" maxlength="300"></textarea></div><p id="customer-error" class="form-error full" role="alert"></p></form>', '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="customer-form">Create customer</button>'); }
  function openCustomerEditModal(customer) { openModal('Update customer', 'Add a valid email before this account can be used for a one-click receipt.', `<form id="customer-edit-form" class="form-grid" data-customer-id="${customer.id}" novalidate><div class="field full"><label class="field-label" for="customer-edit-name">Customer name *</label><input id="customer-edit-name" name="name" required maxlength="200" value="${escapeHtml(customer.name)}" data-modal-autofocus></div><div class="field full"><label class="field-label" for="customer-edit-email">Customer email *</label><input id="customer-edit-email" name="email" type="email" required maxlength="254" value="${escapeHtml(customer.email || '')}" placeholder="orders@customer.example"></div><div class="field"><label class="field-label" for="customer-edit-type">Customer type</label><input id="customer-edit-type" name="customer_type" maxlength="100" value="${escapeHtml(customer.customer_type || '')}"></div><div class="field"><label class="field-label" for="customer-edit-contact">Contact number</label><input id="customer-edit-contact" name="contact_no" maxlength="50" type="tel" inputmode="tel" value="${escapeHtml(customer.contact_no || '')}" placeholder="+63 917 000 0000"></div><div class="field full"><label class="field-label" for="customer-edit-address">Address</label><textarea id="customer-edit-address" name="address" rows="3" maxlength="300">${escapeHtml(customer.address || '')}</textarea></div><p id="customer-edit-error" class="form-error full" role="alert"></p></form>`, '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="customer-edit-form">Save customer</button>'); }
  function openProductModal() {
    const initialStockField = state.user.role === 'ADMIN'
      ? '<div class="field full"><label class="field-label" for="product-stock">Initial stock</label><input id="product-stock" type="number" min="0" step="1" value="0"></div>'
      : '<div class="notice full">New products start at zero stock. Warehouse or Admin can receive stock afterward.</div>';
    openModal(
      'Add a product',
      'Add a product image and company-specific product details.',
      `<form id="product-form" class="form-grid" novalidate>
        <div class="field full"><label class="field-label" for="product-image-file">Product image *</label><input id="product-image-file" type="file" accept="image/jpeg,image/png,image/webp" required data-modal-autofocus><p class="profile-photo-help">JPEG, PNG, or WebP. Maximum file size: 512 KB.</p><img id="product-image-preview" class="product-image-preview" alt="Product image preview" hidden></div>
        <div class="field"><label class="field-label" for="product-sku">SKU *</label><input id="product-sku" required maxlength="50"></div>
        <div class="field"><label class="field-label" for="product-name">Product name *</label><input id="product-name" required maxlength="200"></div>
        <div class="field full"><label class="field-label" for="product-category">Category</label><input id="product-category" list="product-category-options" maxlength="150" placeholder="Type or choose a category"><p class="profile-photo-help">Suggestions are optional; enter any category that fits your catalog.</p>${productCategoryDatalist()}</div>
        <div class="field"><label class="field-label" for="product-unit">Stock / selling unit *</label><input id="product-unit" required maxlength="50" placeholder="e.g. box, kg, set, piece"><p class="profile-photo-help">Use the unit your company counts or sells; there are no fixed choices.</p></div>
        <div class="field"><label class="field-label" for="product-price">Unit price (PHP) *</label><input id="product-price" type="number" min="0" step="0.01" placeholder="e.g. 1000.00" required><p class="profile-photo-help">Enter pesos, with up to two decimal places. 1000 and 1000.00 both mean PHP 1,000.</p></div>
        <div class="field"><label class="field-label" for="product-reorder">Reorder level</label><input id="product-reorder" type="number" min="0" step="1" value="0"></div>
        ${initialStockField}
        <p id="product-error" class="form-error full" role="alert"></p>
      </form>`,
      '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="product-form">Create product</button>',
    );
  }

  function openProductEditModal(product) {
    openModal(
      'Edit product',
      'Only Admin can update product details. SKU stays fixed so existing orders and stock history remain linked.',
      `<form id="product-edit-form" class="form-grid" data-product-id="${product.id}" novalidate>
        <div class="field full"><div class="selected-product">${productThumb(product)}<div class="selected-product-copy"><strong>${escapeHtml(product.name)}</strong><span>${escapeHtml(product.sku)}</span></div></div></div>
        <div class="field full"><label class="field-label" for="product-edit-image-file">Replace product image (optional)</label><input id="product-edit-image-file" type="file" accept="image/jpeg,image/png,image/webp"><p class="profile-photo-help">JPEG, PNG, or WebP. Maximum file size: 512 KB.</p><img id="product-edit-image-preview" class="product-image-preview" alt="Replacement product image preview" hidden></div>
        <div class="field"><label class="field-label" for="product-edit-name">Product name *</label><input id="product-edit-name" maxlength="200" value="${escapeHtml(product.name)}" required data-modal-autofocus></div>
        <div class="field"><label class="field-label" for="product-edit-unit">Stock / selling unit *</label><input id="product-edit-unit" maxlength="50" value="${escapeHtml(product.unit)}" required placeholder="e.g. box, kg, set, piece"></div>
        <div class="field full"><label class="field-label" for="product-edit-category">Category</label><input id="product-edit-category" list="product-category-options" maxlength="150" value="${escapeHtml(product.category || '')}" placeholder="Type or choose a category"><p class="profile-photo-help">Suggestions are optional; enter any category that fits your catalog.</p>${productCategoryDatalist()}</div>
        <div class="field"><label class="field-label" for="product-edit-price">Unit price (PHP) *</label><input id="product-edit-price" type="number" min="0" step="0.01" value="${centavosToPesosInput(product.unit_price_cents)}" placeholder="e.g. 1000.00" required><p class="profile-photo-help">Enter pesos, with up to two decimal places. 1000 and 1000.00 both mean PHP 1,000.</p></div>
        <div class="field"><label class="field-label" for="product-edit-reorder">Reorder level</label><input id="product-edit-reorder" type="number" min="0" step="1" value="${product.reorder_level}"></div>
        <p id="product-edit-error" class="form-error full" role="alert"></p>
      </form>`,
      '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="product-edit-form">Save changes</button>',
      { wide: true },
    );
  }

  function openProductStatusModal(product, nextActive) {
    const action = nextActive ? 'Restore' : 'Archive';
    openModal(
      `${action} ${product.name}?`,
      nextActive ? 'This product will be available for new orders again.' : 'This product will be hidden from new orders. Existing orders and stock history remain intact.',
      `<p>${nextActive ? 'Restore' : 'Archive'} <strong>${escapeHtml(product.name)}</strong> (${escapeHtml(product.sku)})?</p>`,
      `<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button ${nextActive ? 'button-primary' : 'button-danger'}" type="button" data-confirm-product-active="${product.id}" data-next-active="${nextActive}">${action} product</button>`,
    );
  }
  function openReceipt(order) { const items = order.items || []; const recipient = order.customer?.email || order.customer_email || ''; openModal('Order confirmed', 'Reservation completed. This receipt is ready to print or share.', `<div class="receipt-paper" id="receipt-paper"><p class="caption">ALPEN / OPERATIONS</p><h3>Customer order receipt</h3><div class="receipt-meta"><span>${escapeHtml(order.order_no || 'Order')}</span><span>${dateTime(order.submitted_at || new Date().toISOString())}</span></div><p><strong>${escapeHtml(order.customer?.name || order.customer_name || 'Customer')}</strong><br><span>${escapeHtml(recipient || 'Customer email not available')}</span></p><table class="receipt-table"><tbody>${items.map((item) => `<tr><td>${escapeHtml(item.name || item.product_name)} × ${item.qty}</td><td class="text-right">${money(item.line_total_cents || item.qty * item.unit_price_cents)}</td></tr>`).join('')}</tbody></table><div class="receipt-total"><span>Total</span><span>${money(order.total_cents)}</span></div><p style="margin-bottom:0;font-size:11px">Status: ${statusLabel(order.status || 'SUBMITTED')}. Reservation and approval state are tracked in Alpen.</p></div>`, `<button class="button button-secondary" type="button" data-print-receipt="true">Print receipt</button><button class="button button-primary" type="button" data-email-receipt="${escapeHtml(recipient)}">Email preview</button>`); }
  function openApprovalModal(action, approvalId) { const labels = { approve: ['Approve order', 'Add an optional note before approving the reserved order.'], hold: ['Hold order', 'Keep the reservation active while the team investigates.'], reject: ['Reject order', 'Rejecting releases the active reservation. Record a reason.'] }; const [title, subtitle] = labels[action]; openModal(title, subtitle, `<form id="approval-form" data-approval-action="${action}" data-approval-id="${approvalId}" novalidate><label class="field-label" for="approval-note">Decision note ${action === 'approve' ? '<span class="sub-cell" style="display:inline">optional</span>' : '*'}</label><textarea id="approval-note" rows="4" ${action === 'approve' ? '' : 'required'} data-modal-autofocus>${action === 'approve' ? '' : 'Reviewed in operations workspace'}</textarea><p id="approval-error" class="form-error" role="alert"></p></form>`, `<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button ${action === 'approve' ? 'button-success' : action === 'hold' ? 'button-warning' : 'button-danger'}" type="submit" form="approval-form">${title}</button>`); }
  function openCancelModal(orderId) { openModal('Cancel order', 'This releases any active reservation. Add a reason for the audit trail.', `<form id="cancel-form" data-order-id="${orderId}" novalidate><label class="field-label" for="cancel-reason">Cancellation reason *</label><textarea id="cancel-reason" rows="4" required data-modal-autofocus>Customer request</textarea><p id="cancel-error" class="form-error" role="alert"></p></form>`, '<button class="button button-secondary" type="button" data-close-modal="true">Keep order</button><button class="button button-danger" type="submit" form="cancel-form">Cancel order</button>'); }
  function openFeedbackModal(existing = null) { if (existing) { openModal('Issue case', 'Give this case an owner, resolution, and clear next status.', `<form id="feedback-update-form" data-feedback-id="${existing.id}" novalidate><div class="notice"><strong>${escapeHtml(statusLabel(existing.case_type))}</strong> · ${escapeHtml(existing.description)}</div><label class="field-label" for="feedback-status">Status</label><select id="feedback-status"><option value="OPEN" ${existing.status === 'OPEN' ? 'selected' : ''}>Open</option><option value="IN_PROGRESS" ${existing.status === 'IN_PROGRESS' ? 'selected' : ''}>In progress</option><option value="RESOLVED" ${existing.status === 'RESOLVED' ? 'selected' : ''}>Resolved</option><option value="CLOSED" ${existing.status === 'CLOSED' ? 'selected' : ''}>Closed</option></select><label class="field-label" for="feedback-resolution">Resolution</label><textarea id="feedback-resolution" rows="4">${escapeHtml(existing.resolution || '')}</textarea><p id="feedback-error" class="form-error" role="alert"></p></form>`, '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="feedback-update-form">Save case</button>'); return; } openModal('Create issue case', 'Record a complaint, damaged item, wrong item, or stock discrepancy.', `<form id="feedback-form" class="form-grid" novalidate><div class="field"><label class="field-label" for="feedback-type">Case type</label><select id="feedback-type"><option value="CUSTOMER_COMPLAINT">Customer complaint</option><option value="DAMAGED_GOODS">Damaged goods</option><option value="WRONG_ITEM">Wrong item</option><option value="STOCK_DISCREPANCY">Stock discrepancy</option><option value="OTHER">Other</option></select></div><div class="field"><label class="field-label" for="feedback-priority">Priority</label><select id="feedback-priority"><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="URGENT">Urgent</option><option value="LOW">Low</option></select></div><div class="field"><label class="field-label" for="feedback-customer">Customer ID <span class="sub-cell" style="display:inline">optional</span></label><input id="feedback-customer" type="number" min="1"></div><div class="field"><label class="field-label" for="feedback-order">Order ID <span class="sub-cell" style="display:inline">optional</span></label><input id="feedback-order" type="number" min="1"></div><div class="field full"><label class="field-label" for="feedback-product">Product ID <span class="sub-cell" style="display:inline">optional</span></label><input id="feedback-product" type="number" min="1"></div><div class="field full"><label class="field-label" for="feedback-description">Description *</label><textarea id="feedback-description" rows="4" required data-modal-autofocus placeholder="What happened, and what should the next team know?"></textarea></div><p id="feedback-error" class="form-error full" role="alert"></p></form>`, '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="feedback-form">Create case</button>'); }

  function openNoticeModal(orderId) { openModal('Send follow-up', 'Leave a lightweight handoff note for another department. This UI-only notice appears in your Alpen notification feed.', `<form id="notice-form" data-order-id="${orderId}" novalidate><div class="form-grid"><div class="field"><label class="field-label" for="notice-department">Send to</label><select id="notice-department"><option value="OFFICE">Office</option><option value="WAREHOUSE">Warehouse</option><option value="MANAGER">Manager</option><option value="SALES">Sales</option></select></div><div class="field"><label class="field-label" for="notice-delay-reason">Delay reason <span class="sub-cell" style="display:inline">optional</span></label><input id="notice-delay-reason" maxlength="160" placeholder="Awaiting approval, stock check, or route update"></div><div class="field full"><label class="field-label" for="notice-note">Message *</label><textarea id="notice-note" rows="4" required data-modal-autofocus placeholder="What should the next team know or follow up on?"></textarea></div></div><p id="notice-error" class="form-error" role="alert"></p></form>`, '<button class="button button-secondary" type="button" data-close-modal="true">Cancel</button><button class="button button-primary" type="submit" form="notice-form">Send notice</button>'); }

  function followUpReportData(item) {
    const payload = item?.payload || {};
    return {
      orderId: payload.order_no || (payload.order_id ? `Order #${payload.order_id}` : 'Not recorded'),
      originatingDepartment: payload.originating_department || ROLE_LABELS[state.user?.role] || 'Operations',
      targetDepartment: payload.department ? (ROLE_LABELS[payload.department] || statusLabel(payload.department)) : 'Not recorded',
      delayReason: payload.delay_reason || payload.note || 'Not recorded',
      createdAt: item?.createdAt || new Date().toISOString(),
      actionsTaken: payload.action_taken || 'Follow-up notice sent',
      resolutionStatus: payload.resolution_status || 'Open',
      message: payload.note || 'No additional message recorded.',
    };
  }

  function followUpReportMarkup(data) {
    const row = (label, value) => `<div class="report-field"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
    return `<div id="follow-up-report" class="follow-up-report"><div class="report-intro"><span class="eyebrow">ALPEN / FOLLOW-UP RECORD</span><strong>${escapeHtml(data.orderId)}</strong>${statusBadge(data.resolutionStatus)}</div><dl class="report-grid">${row('Order ID', data.orderId)}${row('Originating department', data.originatingDepartment)}${row('Target department', data.targetDepartment)}${row('Delay reason', data.delayReason)}${row('Notice timestamp', dateTime(data.createdAt))}${row('Actions taken', data.actionsTaken)}${row('Resolution status', data.resolutionStatus)}</dl><div class="report-message"><span class="caption">Handoff message</span><p>${escapeHtml(data.message)}</p></div></div>`;
  }

  function reportDocument(data) {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Alpen follow-up report — ${escapeHtml(data.orderId)}</title><style>body{margin:0;padding:40px;font:15px/1.55 Arial,sans-serif;color:#15283a;background:#f5f8fb}main{max-width:820px;margin:auto;background:#fff;border:1px solid #d9e3ec;padding:36px;border-radius:16px}h1{margin:0 0 6px;font-size:28px}p{margin:8px 0}.eyebrow{color:#275d83;letter-spacing:.12em;font-size:11px;font-weight:700}.meta{display:grid;grid-template-columns:repeat(2,1fr);gap:16px;margin:28px 0}.field{border-top:1px solid #d9e3ec;padding-top:10px}.field span{display:block;color:#647789;font-size:12px}.field strong{display:block;margin-top:4px}.message{border-left:4px solid #db2526;padding:12px 16px;background:#f8fafc}</style></head><body><main><span class="eyebrow">ALPEN / FOLLOW-UP RECORD</span><h1>${escapeHtml(data.orderId)}</h1><p>Structured incident and resolution report</p><div class="meta"><div class="field"><span>Originating department</span><strong>${escapeHtml(data.originatingDepartment)}</strong></div><div class="field"><span>Target department</span><strong>${escapeHtml(data.targetDepartment)}</strong></div><div class="field"><span>Delay reason</span><strong>${escapeHtml(data.delayReason)}</strong></div><div class="field"><span>Notice timestamp</span><strong>${escapeHtml(dateTime(data.createdAt))}</strong></div><div class="field"><span>Actions taken</span><strong>${escapeHtml(data.actionsTaken)}</strong></div><div class="field"><span>Resolution status</span><strong>${escapeHtml(data.resolutionStatus)}</strong></div></div><div class="message"><strong>Handoff message</strong><p>${escapeHtml(data.message)}</p></div></main></body></html>`;
  }

  function openFollowUpReport(item) { const data = followUpReportData(item); openModal('Specific follow-up report', 'Review or export the incident and resolution record tied to this notice.', followUpReportMarkup(data), `<button class="button button-secondary" type="button" data-print-followup-report="${item.id}">Print / save PDF</button><button class="button button-primary" type="button" data-download-followup-report="${item.id}">Download report</button>`, { wide: true }); }
  function printFollowUpReport(item) { const popup = window.open('', '_blank', 'width=900,height=800'); if (!popup) { showToast('Allow pop-ups to print the follow-up report.', 'error'); return; } popup.document.write(reportDocument(followUpReportData(item))); popup.document.close(); popup.focus(); popup.print(); }
  function downloadFollowUpReport(item) { const data = followUpReportData(item); const blob = new Blob([reportDocument(data)], { type: 'text/html;charset=utf-8' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `alpen-follow-up-${slug(data.orderId)}.html`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); showToast('Follow-up report downloaded.', 'success'); }
  async function openOrderDetail(orderId) { try { const result = await api(`/orders/${orderId}`); const order = result.value; openModal(order.order_no, 'Order lifecycle and reservation context', `<div class="grid grid-2"><div class="mini-stat"><strong>${statusBadge(order.status)}</strong><span>Status</span></div><div class="mini-stat"><strong>${money(order.total_cents)}</strong><span>Total</span></div></div><div class="notice" style="margin-top:16px"><strong>${escapeHtml(order.customer?.name || 'Customer')}</strong><br>${escapeHtml(order.customer?.email || 'Customer email not saved')}<br>${escapeHtml(order.customer?.customer_type || '')}<br><span>${dateTime(order.submitted_at)}</span></div><div class="orders-table-wrap" style="margin-top:16px"><table><thead><tr><th>Product</th><th>Qty</th><th>Total</th></tr></thead><tbody>${(order.items || []).map((item) => `<tr><td class="strong-cell">${escapeHtml(item.name)}<span class="sub-cell">${escapeHtml(item.sku || '')}</span></td><td>${number(item.qty)}</td><td>${money(item.line_total_cents)}</td></tr>`).join('')}</tbody></table></div>`, `<button class="button button-secondary" type="button" data-open-notice="${order.id}">Send follow-up</button><button class="button button-secondary" type="button" data-close-modal="true">Close</button>`); } catch (error) { showToast(error.message, 'error'); } }
  async function openProductDetail(productId) { try { const product = await api(`/products/${productId}`); const movements = state.user.role === 'AGENT' ? { value: [] } : await api(`/products/${productId}/movements?limit=8`); openModal(product.value.name, `${product.value.sku} · ${product.value.category || 'Uncategorized'}`, `<div class="selected-product">${productThumb(product.value)}<div class="selected-product-copy"><strong>${money(product.value.unit_price_cents)}</strong><span>${number(product.value.available)} available · ${number(product.value.reserved)} reserved · reorder at ${number(product.value.reorder_level)}</span></div></div>${state.user.role === 'AGENT' ? '<div class="notice" style="margin-top:16px">Stock availability is live. Movement history is visible to warehouse and management roles.</div>' : `<div class="panel" style="margin-top:16px"><div class="panel-head"><h3 class="panel-title">Recent stock movements</h3></div><div class="orders-table-wrap"><table><thead><tr><th>Movement</th><th>On hand</th><th>Reserved</th><th>When</th></tr></thead><tbody>${movements.value.map((row) => `<tr><td class="strong-cell">${escapeHtml(statusLabel(row.movement_type))}<span class="sub-cell">${escapeHtml(statusLabel(row.reason || ''))}</span></td><td>${row.on_hand_delta}</td><td>${row.reserved_delta}</td><td>${dateTime(row.created_at)}</td></tr>`).join('')}</tbody></table></div></div>`}`, '<button class="button button-secondary" type="button" data-close-modal="true">Close</button>', { wide: true }); } catch (error) { showToast(error.message, 'error'); } }

  async function submitProduct(event) { event.preventDefault(); try { await api('/products', { method: 'POST', body: { sku: $('#new-sku').value.trim(), name: $('#new-name').value.trim(), category: $('#new-category').value.trim(), unit: $('#new-unit').value, unit_price_cents: Number($('#new-price').value), reorder_level: Number($('#new-reorder').value), initial_on_hand: Number($('#new-stock').value) } }); showToast('Product created.', 'success'); await renderView(); } catch (error) { $('#product-error').textContent = error.message; } }

  async function handleModalSubmit(event) {
    const form = event.target; if (!form.id) return; event.preventDefault();
    try {
      if (form.id === 'add-user-form') {
        const submitter = event.submitter;
        if (submitter?.disabled) return;
        if (submitter) submitter.disabled = true;
        form.querySelector('.form-error').textContent = '';
        try {
          await api('/users', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
          closeModal();
          showToast('User created.', 'success');
          await renderView();
        } finally {
          if (submitter) submitter.disabled = false;
        }
        return;
      }
      if (form.id === 'customer-form') {
        const name = $('#customer-name').value.trim();
        const email = $('#customer-email').value.trim().toLowerCase();
        const contact = $('#customer-contact').value.trim();
        if (!name || !email) { $('#customer-error').textContent = 'Customer name and email are required.'; return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $('#customer-error').textContent = 'Enter a valid customer email address.'; return; }
        if (contact && !/^[0-9+()\-\s]{5,50}$/.test(contact)) { $('#customer-error').textContent = 'Use digits and phone separators only for the contact number.'; return; }
        const submitter = event.submitter;
        if (submitter?.disabled) return;
        const originalLabel = submitter?.textContent;
        if (submitter) { submitter.disabled = true; submitter.textContent = 'Saving…'; submitter.setAttribute('aria-busy', 'true'); }
        try {
          const result = await api('/customers', { method: 'POST', body: { name, email, customer_type: $('#customer-type').value.trim() || undefined, contact_no: contact || undefined, address: $('#customer-address').value.trim() || undefined } });
          if (!result.value?.id || result.value.email !== email) throw new Error('Customer was created, but the API did not return the saved email. Restart the backend, then try again.');
          state.orderCustomerId = result.value.id;
          closeModal();
          showToast('Customer created and selected.', 'success');
          await renderAgent($('#view-root'));
        } finally {
          if (submitter) { submitter.disabled = false; submitter.textContent = originalLabel || 'Create customer'; submitter.removeAttribute('aria-busy'); }
        }
        return;
      }
      if (form.id === 'customer-edit-form') { const name = $('#customer-edit-name').value.trim(); const email = $('#customer-edit-email').value.trim(); const contact = $('#customer-edit-contact').value.trim(); if (!name || !email) { $('#customer-edit-error').textContent = 'Customer name and email are required.'; return; } if (contact && !/^[0-9+()\-\s]{5,50}$/.test(contact)) { $('#customer-edit-error').textContent = 'Use digits and phone separators only for the contact number.'; return; } await api(`/customers/${form.dataset.customerId}`, { method: 'PATCH', body: { name, email, customer_type: $('#customer-edit-type').value.trim() || null, contact_no: contact || null, address: $('#customer-edit-address').value.trim() || null } }); closeModal(); showToast('Customer email saved.', 'success'); await renderView(); return; }
      if (form.id === 'user-edit-form') {
        const fullName = $('#user-edit-name').value.trim();
        const role = $('#user-edit-role').value;
        if (!fullName) {
          $('#user-edit-error').textContent = 'Full name is required.';
          $('#user-edit-name').focus();
          return;
        }
        await api(`/users/${form.dataset.userId}`, { method: 'PATCH', body: { full_name: fullName, role } });
        closeModal();
        showToast('User profile and role updated.', 'success');
        await renderView();
        return;
      }
      if (form.id === 'profile-photo-form') {
        const file = $('#profile-photo-file').files?.[0];
        if (!file) { $('#profile-photo-error').textContent = 'Choose a JPEG, PNG, or WebP image to upload.'; return; }
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          $('#profile-photo-error').textContent = 'Choose a JPEG, PNG, or WebP image.';
          return;
        }
        if (file.size < 1 || file.size > 512 * 1024) {
          $('#profile-photo-error').textContent = 'Choose an image no larger than 512 KB.';
          return;
        }
        const submitter = event.submitter;
        if (submitter?.disabled) return;
        const originalLabel = submitter?.textContent;
        if (submitter) { submitter.disabled = true; submitter.textContent = 'Saving…'; submitter.setAttribute('aria-busy', 'true'); }
        try {
          const dataUrl = await readFileAsDataUrl(file);
          const result = await api('/auth/me/profile-photo', { method: 'PUT', body: { data_url: dataUrl } });
          state.user.profile_photo_data_url = result.value.profile_photo_data_url;
          renderUser();
          closeModal();
          showToast('Profile photo updated.', 'success');
        } finally {
          if (submitter) { submitter.disabled = false; submitter.textContent = originalLabel || 'Save photo'; submitter.removeAttribute('aria-busy'); }
        }
        return;
      }
      if (form.id === 'product-form') {
        const file = $('#product-image-file').files?.[0];
        if (!file) { $('#product-error').textContent = 'Choose a JPEG, PNG, or WebP product image.'; return; }
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          $('#product-error').textContent = 'Choose a JPEG, PNG, or WebP product image.';
          return;
        }
        if (file.size < 1 || file.size > 512 * 1024) {
          $('#product-error').textContent = 'Choose a product image no larger than 512 KB.';
          return;
        }
        const submitter = event.submitter;
        if (submitter?.disabled) return;
        const originalLabel = submitter?.textContent;
        if (submitter) { submitter.disabled = true; submitter.textContent = 'Saving…'; submitter.setAttribute('aria-busy', 'true'); }
        try {
          const imageDataUrl = await readFileAsDataUrl(file);
          await api('/products', {
            method: 'POST',
            body: {
              sku: $('#product-sku').value.trim(),
              name: $('#product-name').value.trim(),
              category: $('#product-category').value.trim() || undefined,
              unit: $('#product-unit').value,
              unit_price_cents: pesosToCentavos($('#product-price').value),
              reorder_level: Number($('#product-reorder').value || 0),
              initial_on_hand: Number($('#product-stock')?.value || 0),
              image_data_url: imageDataUrl,
            },
          });
          closeModal();
          showToast('Product created and stock initialized.', 'success');
          await renderView();
        } finally {
          if (submitter) { submitter.disabled = false; submitter.textContent = originalLabel || 'Create product'; submitter.removeAttribute('aria-busy'); }
        }
        return;
      }
      if (form.id === 'product-edit-form') {
        const file = $('#product-edit-image-file').files?.[0];
        if (file && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          $('#product-edit-error').textContent = 'Choose a JPEG, PNG, or WebP product image.';
          return;
        }
        if (file && (file.size < 1 || file.size > 512 * 1024)) {
          $('#product-edit-error').textContent = 'Choose a product image no larger than 512 KB.';
          return;
        }
        const submitter = event.submitter;
        if (submitter?.disabled) return;
        const originalLabel = submitter?.textContent;
        if (submitter) { submitter.disabled = true; submitter.textContent = 'Saving…'; submitter.setAttribute('aria-busy', 'true'); }
        try {
          const body = {
            name: $('#product-edit-name').value.trim(),
            unit: $('#product-edit-unit').value.trim(),
            category: $('#product-edit-category').value.trim() || null,
            unit_price_cents: pesosToCentavos($('#product-edit-price').value),
            reorder_level: Number($('#product-edit-reorder').value || 0),
          };
          if (file) body.image_data_url = await readFileAsDataUrl(file);
          await api(`/products/${form.dataset.productId}`, { method: 'PATCH', body });
          closeModal();
          showToast('Product details updated.', 'success');
          await renderView();
        } finally {
          if (submitter) { submitter.disabled = false; submitter.textContent = originalLabel || 'Save changes'; submitter.removeAttribute('aria-busy'); }
        }
        return;
      }
      if (form.id === 'approval-form') { const action = form.dataset.approvalAction; const note = $('#approval-note').value.trim(); if (action !== 'approve' && !note) { $('#approval-error').textContent = 'Add a decision note before continuing.'; return; } await api(`/approvals/${form.dataset.approvalId}/${action}`, { method: 'POST', body: { note: note || undefined } }); closeModal(); showToast({ approve: 'Order approved.', hold: 'Order placed on hold.', reject: 'Order rejected and reservation released.' }[action], 'success'); await renderView(); return; }
      if (form.id === 'cancel-form') { const reason = $('#cancel-reason').value.trim(); if (!reason) { $('#cancel-error').textContent = 'Add a cancellation reason.'; return; } await api(`/orders/${form.dataset.orderId}/cancel`, { method: 'POST', body: { reason } }); closeModal(); showToast('Order cancelled and reservation released.', 'success'); await renderView(); return; }
      if (form.id === 'notice-form') { const note = $('#notice-note').value.trim(); if (!note) { $('#notice-error').textContent = 'Add a short handoff note.'; return; } const item = addNotification('notice.sent', { order_id: Number(form.dataset.orderId), originating_department: ROLE_LABELS[state.user?.role] || 'Operations', department: $('#notice-department').value, delay_reason: $('#notice-delay-reason').value.trim() || note, action_taken: 'Follow-up notice sent', resolution_status: 'Open', note }); closeModal(); showToast('Follow-up added to the notification feed.', 'success'); openFollowUpReport(item); return; }
      if (form.id === 'feedback-form') { const description = $('#feedback-description').value.trim(); if (!description) { $('#feedback-error').textContent = 'Describe the issue so another team can act on it.'; return; } await api('/feedback-cases', { method: 'POST', body: { case_type: $('#feedback-type').value, priority: $('#feedback-priority').value, customer_id: Number($('#feedback-customer').value) || undefined, order_id: Number($('#feedback-order').value) || undefined, product_id: Number($('#feedback-product').value) || undefined, description } }); closeModal(); showToast('Issue case created.', 'success'); await renderView(); return; }
      if (form.id === 'feedback-update-form') { await api(`/feedback-cases/${form.dataset.feedbackId}`, { method: 'PATCH', body: { status: $('#feedback-status').value, resolution: $('#feedback-resolution').value.trim() || null } }); closeModal(); showToast('Issue case updated.', 'success'); await renderView(); }
    } catch (error) { const errorTarget = form.querySelector('.form-error'); if (errorTarget) errorTarget.textContent = error.message; else showToast(error.message, 'error'); }
  }

  async function handleClick(event) {
    const clickedElement = event.target instanceof Element ? event.target : null;
    if (clickedElement && !clickedElement.closest('.account-menu-wrap')) closeAccountMenu();
    const target = clickedElement?.closest('button, a, tr, article, [data-view], [data-feedback-detail]'); if (!target) return;
    if (target.dataset.toggleLandingMenu) {
      const menu = $('#landing-menu');
      const open = menu?.classList.toggle('is-open') === true;
      target.setAttribute('aria-expanded', String(open));
      target.querySelector('.sr-only').textContent = open ? 'Close landing navigation' : 'Open landing navigation';
      return;
    }
    if (target.closest('#landing-menu')) {
      $('#landing-menu')?.classList.remove('is-open');
      document.querySelector('[data-toggle-landing-menu]')?.setAttribute('aria-expanded', 'false');
    }
    if (target.dataset.manageProfilePhoto) { closeAccountMenu(); openProfilePhotoModal(); return; }
    if (target.dataset.removeProfilePhoto !== undefined) {
      target.disabled = true;
      try {
        const result = await api('/auth/me/profile-photo', { method: 'DELETE' });
        state.user.profile_photo_data_url = result.value.profile_photo_data_url;
        renderUser();
        closeModal();
        showToast('Profile photo removed.', 'success');
      } catch (error) {
        target.disabled = false;
        const errorTarget = $('#profile-photo-error');
        if (errorTarget) errorTarget.textContent = error.message;
        else showToast(error.message, 'error');
      }
      return;
    }
    if (target.dataset.openLogin) { openLoginScreen(); return; }
    if (target.dataset.openRegister) { showScreen('register'); $('#signup-full-name')?.focus(); return; }
    if (target.dataset.addAccount) { openAccountLogin('', 'add'); return; }
    if (target.dataset.switchAccount !== undefined) {
      const account = rememberedAccounts().find((item) => item.id === Number(target.dataset.switchAccount));
      if (!account) { showToast('This saved account is no longer available. Sign in with Add account instead.', 'error'); renderAccountMenu(); return; }
      openAccountLogin(account.username, 'switch');
      return;
    }
    if (target.dataset.accountSignout) { await signOut(); return; }
    if (target.dataset.cancelAccountLogin) { await cancelAccountLogin(); return; }
    if (target.dataset.showLanding) {
      if (state.user) { await cancelAccountLogin(); return; }
      showScreen('landing');
      return;
    }
    if (target.dataset.view) { event.preventDefault(); closeNotificationCenter(); closeModal(); await navigateToView(target.dataset.view); return; }
    if (target.dataset.openGlobalSearch) { openGlobalSearch(); return; }
    if (target.dataset.openAddUser && state.user?.role === 'ADMIN') { openAddUserModal(); return; }
    if (target.dataset.openCustomerModal) { openCustomerModal(); return; }
    if (target.dataset.editCustomer) { const customer = state.cachedCustomers.find((item) => item.id === Number(target.dataset.editCustomer)); if (customer) openCustomerEditModal(customer); return; }
    if (target.dataset.openProductModal) { openProductModal(); return; }
    if (target.dataset.editProduct !== undefined) {
      const product = state.cachedProducts.find((item) => item.id === Number(target.dataset.editProduct));
      if (product && canEditProducts()) openProductEditModal(product);
      return;
    }
    if (target.dataset.setProductActive !== undefined) {
      const product = state.cachedProducts.find((item) => item.id === Number(target.dataset.setProductActive));
      if (product) openProductStatusModal(product, target.dataset.nextActive === 'true');
      return;
    }
    if (target.dataset.confirmProductActive !== undefined) {
      const nextActive = target.dataset.nextActive === 'true';
      target.disabled = true;
      try {
        await api(`/products/${target.dataset.confirmProductActive}`, { method: 'PATCH', body: { is_active: nextActive } });
        closeModal();
        showToast(nextActive ? 'Product restored to the catalog.' : 'Product archived. Existing history is preserved.', 'success');
        await renderView();
      } catch (error) {
        target.disabled = false;
        showToast(error.message, 'error');
      }
      return;
    }
    if (target.dataset.openProductPicker) { openProductPicker(); return; }
    if (target.dataset.openFeedbackModal) { openFeedbackModal(); return; }
    if (target.dataset.openNotice) { openNoticeModal(target.dataset.openNotice); return; }
    if (target.dataset.closeModal) { if (target.classList.contains('modal-backdrop') && event.target !== target) return; closeModal(); return; }
    if (target.dataset.approveSignup !== undefined) {
      const role = target.closest('tr')?.querySelector('[data-signup-role]')?.value;
      if (!role) {
        showToast('Choose a role before approving this request.', 'error');
        target.closest('tr')?.querySelector('[data-signup-role]')?.focus();
        return;
      }
      target.disabled = true;
      try {
        await api(`/signup-requests/${target.dataset.approveSignup}/approve`, { method: 'POST', body: { role } });
        showToast('Signup request approved. The assigned role can now sign in.', 'success');
        await renderView();
      } catch (error) {
        target.disabled = false;
        showToast(error.message, 'error');
      }
      return;
    }
    if (target.dataset.declineSignup !== undefined) {
      openSignupDeclineModal(target.dataset.declineSignup, target.dataset.applicant);
      return;
    }
    if (target.dataset.confirmDeclineSignup !== undefined) {
      target.disabled = true;
      try {
        await api(`/signup-requests/${target.dataset.confirmDeclineSignup}/decline`, { method: 'POST', body: {} });
        closeModal();
        showToast('Signup request declined.', 'success');
        await renderView();
      } catch (error) {
        target.disabled = false;
        showToast(error.message, 'error');
      }
      return;
    }
    if (target.dataset.editUser !== undefined) {
      openUserEditModal(target.dataset.editUser, target.dataset.userName, target.dataset.userRole);
      return;
    }
    if (target.dataset.toggleUserActive !== undefined) {
      openUserActiveModal(target.dataset.toggleUserActive, target.dataset.userName, target.dataset.nextActive === 'true');
      return;
    }
    if (target.dataset.confirmUserActive !== undefined) {
      const isActive = target.dataset.nextActive === 'true';
      target.disabled = true;
      try {
        await api(`/users/${target.dataset.confirmUserActive}`, { method: 'PATCH', body: { is_active: isActive } });
        closeModal();
        showToast(isActive ? 'Workspace access restored.' : 'User access removed. Existing records are retained.', 'success');
        await renderView();
      } catch (error) {
        target.disabled = false;
        showToast(error.message, 'error');
      }
      return;
    }
    if (target.dataset.selectProduct) { state.selectedProduct = state.cachedProducts.find((product) => product.id === Number(target.dataset.selectProduct)); closeModal(); const holder = $('#selected-product-holder'); if (holder) holder.innerHTML = selectedProductMarkup(state.selectedProduct); const cue = $('#availability-cue'); if (cue) cue.innerHTML = `Available now <strong>${number(state.selectedProduct.available)}</strong> · reserved ${number(state.selectedProduct.reserved)}`; return; }
    if (target.dataset.notificationReport) { const item = state.notifications.find((notification) => notification.id === target.dataset.notificationReport); if (item) { item.unread = false; saveNotifications(); renderNotificationCenter(); openFollowUpReport(item); } return; }
    if (target.dataset.notificationId) {
      const item = state.notifications.find((notification) => notification.id === target.dataset.notificationId);
      if (!item) return;
      item.unread = false;
      saveNotifications();
      renderNotificationCenter();
      closeNotificationCenter();
      if (canAccessView(item.view)) {
        await navigateToView(item.view);
      } else if (item.eventName === 'stock.changed' && canAccessView('inventory')) {
        await navigateToView('inventory');
      } else if (item.view === 'orders' && item.payload?.order_id) {
        await openOrderDetail(item.payload.order_id);
      }
      return;
    }
    if (target.dataset.dismissNotification) { state.notifications = state.notifications.filter((item) => item.id !== target.dataset.dismissNotification); saveNotifications(); renderNotificationCenter(); return; }
    if (target.dataset.markAllRead) { state.notifications.forEach((item) => { item.unread = false; }); saveNotifications(); renderNotificationCenter(); return; }
    if (target.dataset.clearNotifications) { state.notifications = []; saveNotifications(); renderNotificationCenter(); return; }
    if (target.dataset.closeNotifications) { closeNotificationCenter(); $('#notification-toggle')?.focus(); return; }
    if (target.dataset.addLine) { const product = state.selectedProduct; const qty = Number($('#order-qty')?.value); if (!product || !Number.isInteger(qty) || qty < 1) { $('#order-error').textContent = 'Choose a product and a positive quantity.'; return; } const existing = state.orderItems.find((item) => item.product_id === product.id); if (existing) existing.qty += qty; else state.orderItems.push({ product_id: product.id, name: product.name, qty, available: product.available, unit_price_cents: product.unit_price_cents }); $('#order-error').textContent = ''; renderCart(state.cachedProducts); return; }
    if (target.dataset.removeLine !== undefined) { state.orderItems.splice(Number(target.dataset.removeLine), 1); renderCart(state.cachedProducts); return; }
    if (target.dataset.cancelOrder) { openCancelModal(target.dataset.cancelOrder); return; }
    if (target.dataset.approvalAction) { openApprovalModal(target.dataset.approvalAction, target.dataset.approvalId); return; }
    if (target.hasAttribute('data-pick-list-expand')) { await togglePickListExpansion(target); return; }
    if (target.dataset.generatePickList) {
      target.disabled = true;
      try {
        await api(`/orders/${target.dataset.generatePickList}/pick-list`, { method: 'POST' });
        showToast('Pick list generated.', 'success');
        await renderView();
      } catch (error) {
        target.disabled = false;
        showToast(error.message, 'error');
      }
      return;
    }
    if (target.dataset.packList) { try { await api(`/pick-lists/${target.dataset.packList}/pack`, { method: 'POST' }); showToast('Pick list marked packed.', 'success'); await renderView(); } catch (error) { showToast(error.message, 'error'); } return; }
    if (target.dataset.dispatchOrder) { try { await api(`/orders/${target.dataset.dispatchOrder}/dispatch`, { method: 'POST', body: {} }); showToast('Order dispatched and reservation consumed.', 'success'); await renderView(); } catch (error) { showToast(error.message, 'error'); } return; }
    if (target.dataset.feedbackDetail) { const item = state.feedbackCases.find((feedback) => feedback.id === Number(target.dataset.feedbackDetail)); if (item) openFeedbackModal(item); return; }
    if (target.dataset.orderDetail) { openOrderDetail(target.dataset.orderDetail); return; }
    if (target.dataset.productDetail) { openProductDetail(target.dataset.productDetail); return; }
    if (target.dataset.customerDetail) { showToast('Customer details are available in the order workspace.', 'info'); return; }
    if (target.dataset.printFollowupReport) { const item = state.notifications.find((notification) => notification.id === target.dataset.printFollowupReport); if (item) printFollowUpReport(item); return; }
    if (target.dataset.downloadFollowupReport) { const item = state.notifications.find((notification) => notification.id === target.dataset.downloadFollowupReport); if (item) downloadFollowUpReport(item); return; }
    if (target.dataset.printReceipt) { window.print(); return; }
    if (target.dataset.emailReceipt !== undefined) { const receipt = $('#receipt-paper')?.innerText || ''; const recipient = target.dataset.emailReceipt; if (!recipient) { showToast('This customer has no email address yet.', 'error'); return; } window.location.href = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent('Alpen order receipt')}&body=${encodeURIComponent(receipt)}`; return; }
    if (target.id === 'sidebar-profile') {
      const menu = $('#account-menu');
      const open = menu.classList.contains('is-hidden');
      if (open) { renderAccountMenu(); menu.classList.remove('is-hidden'); target.setAttribute('aria-expanded', 'true'); }
      else closeAccountMenu();
      return;
    }
    if (target.dataset.confirmSignout) { await signOut(); return; }
    if (target.dataset.refreshView) { await renderView(); return; }
    if (target.id === 'notification-toggle') { const center = $('#notification-center'); const open = center.classList.toggle('is-hidden') === false; target.setAttribute('aria-expanded', String(open)); if (open) renderNotificationCenter(); return; }
    if (target.id === 'back-button') { const previousView = state.viewHistory.pop(); if (previousView) { state.view = previousView; closeNotificationCenter(); closeModal(); updateBackButton(); await renderView(); } return; }
    if (target.id === 'refresh-button') { await renderView(); return; }
  }

  function closeNotificationCenter() { const center = $('#notification-center'); if (!center) return; center.classList.add('is-hidden'); $('#notification-toggle')?.setAttribute('aria-expanded', 'false'); }
  function openGlobalSearch() { const commands = (ROLE_VIEWS[state.user?.role] || []).map((item) => `<button class="button button-ghost" type="button" data-view="${item.id}">${escapeHtml(item.label)}</button>`).join(''); openModal('Search workspace', 'Jump to a workspace command available for your role.', `<input id="global-search" class="search-input" type="search" placeholder="Search your available workspace commands" data-modal-autofocus><div class="landing-step-list" style="margin-top:18px">${commands}</div>`, '<button class="button button-secondary" type="button" data-close-modal="true">Close</button>'); }

  function initEditorialMotion() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    const parallaxItems = [...document.querySelectorAll('[data-editorial-parallax]')];
    let frame = 0;
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const updateParallax = () => {
      frame = 0;
      const viewport = window.innerHeight || 800;
      parallaxItems.forEach((item) => {
        const rect = item.getBoundingClientRect();
        if (!rect.height || rect.bottom < -80 || rect.top > viewport + 80) return;
        const speed = Number(item.dataset.editorialParallax) || .06;
        const progress = (viewport * .5 - (rect.top + rect.height * .5)) / viewport;
        const offset = clamp(progress * speed * 140, -24, 24);
        item.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
      });
    };
    const scheduleParallax = () => { if (!frame) frame = window.requestAnimationFrame(updateParallax); };
    window.addEventListener('scroll', scheduleParallax, { passive: true });
    window.addEventListener('resize', scheduleParallax, { passive: true });
    window.setTimeout(scheduleParallax, 1100);

    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      document.querySelectorAll('[data-magnetic]').forEach((button) => {
        button.addEventListener('pointermove', (event) => {
          const rect = button.getBoundingClientRect();
          const x = clamp((event.clientX - (rect.left + rect.width / 2)) / rect.width * 10, -6, 6);
          const y = clamp((event.clientY - (rect.top + rect.height / 2)) / rect.height * 8, -5, 5);
          button.style.setProperty('--mag-x', `${x.toFixed(2)}px`);
          button.style.setProperty('--mag-y', `${y.toFixed(2)}px`);
        });
        button.addEventListener('pointerleave', () => {
          button.style.setProperty('--mag-x', '0px');
          button.style.setProperty('--mag-y', '0px');
        });
      });
    }
  }

  function init() {
    showScreen('intro');
    const cursorGlow = document.querySelector('.cursor-glow');
    if (cursorGlow && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.addEventListener('pointermove', (event) => { cursorGlow.style.left = `${event.clientX}px`; cursorGlow.style.top = `${event.clientY}px`; document.body.classList.add('cursor-active'); }, { passive: true });
      window.addEventListener('pointerleave', () => document.body.classList.remove('cursor-active'));
    }
    initEditorialMotion();
    const introDelay = new Promise((resolve) => setTimeout(resolve, 950));
    $('#login-form').addEventListener('submit', async (event) => { event.preventDefault(); await signIn($('#login-username').value.trim(), $('#login-password').value); });
    $('#signup-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      await submitSignup($('#signup-full-name').value.trim(), $('#signup-username').value.trim(), $('#signup-password').value);
    });
    $('#signup-form').addEventListener('input', () => {
      $('#signup-error').textContent = '';
      $('#signup-status').textContent = '';
    });
    const passwordToggle = $('#login-password-toggle');
    passwordToggle.addEventListener('click', () => {
      const password = $('#login-password');
      const isVisible = password.type === 'password';
      password.type = isVisible ? 'text' : 'password';
      passwordToggle.setAttribute('aria-pressed', String(isVisible));
      passwordToggle.setAttribute('aria-label', isVisible ? 'Hide password' : 'Show password');
    });
    $('#modal-root').addEventListener('submit', handleModalSubmit);
    $('#modal-root').addEventListener('change', async (event) => {
      const input = event.target;
      if (!['product-image-file', 'product-edit-image-file'].includes(input.id)) return;
      const isEdit = input.id === 'product-edit-image-file';
      const preview = $(isEdit ? '#product-edit-image-preview' : '#product-image-preview');
      const error = $(isEdit ? '#product-edit-error' : '#product-error');
      error.textContent = '';
      const file = input.files?.[0];
      if (!file) { preview.hidden = true; preview.removeAttribute('src'); return; }
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        error.textContent = 'Choose a JPEG, PNG, or WebP product image.';
        preview.hidden = true;
        return;
      }
      if (file.size < 1 || file.size > 512 * 1024) {
        error.textContent = 'Choose a product image no larger than 512 KB.';
        preview.hidden = true;
        return;
      }
      try {
        preview.src = await readFileAsDataUrl(file);
        preview.hidden = false;
      } catch (readError) {
        error.textContent = readError.message;
        preview.hidden = true;
      }
    });
    document.addEventListener('submit', (event) => { if (event.target.id === 'return-form') submitReturn(event); });
    $('#modal-root').addEventListener('input', (event) => { if (event.target.id !== 'product-picker-search') return; const query = event.target.value.toLowerCase(); $('#product-picker-grid').innerHTML = state.cachedProducts.filter((product) => `${product.name} ${product.sku} ${product.category}`.toLowerCase().includes(query)).map(productPickerCard).join('') || '<div class="empty-state"><strong>No matching products</strong>Try another search.</div>'; });
    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') { closeModal(); closeNotificationCenter(); $('#landing-menu')?.classList.remove('is-open'); document.querySelector('[data-toggle-landing-menu]')?.setAttribute('aria-expanded', 'false'); if ($('#account-menu') && !$('#account-menu').classList.contains('is-hidden')) closeAccountMenu(true); } if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); if (state.user) openGlobalSearch(); } });
    $('#notification-toggle').addEventListener('click', (event) => { event.stopPropagation(); const center = $('#notification-center'); const open = center.classList.toggle('is-hidden') === false; $('#notification-toggle').setAttribute('aria-expanded', String(open)); if (open) renderNotificationCenter(); });
    $('#refresh-button').addEventListener('click', () => renderView());
    api('/auth/me').then(async (result) => { await introDelay; state.user = result.value; rememberAccount(state.user); state.view = defaultView(); state.viewHistory = []; updateBackButton(); showScreen('app'); renderUser(); loadNotifications(); connectSse(); await renderView(); }).catch(async () => { await introDelay; showScreen(new URLSearchParams(window.location.search).has('login') ? 'login' : 'landing'); });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
