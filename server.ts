import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { db, getPublicSettings, normalizeIndonesianPhone } from './server/db.ts';
import {
  buildClickToChatUrl,
  dispatchWhatsAppNotification,
  getWhatsAppConfigStatus,
} from './server/whatsapp.ts';
import type {
  AdminDashboardSummary,
  DailyRevenuePoint,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  ProductCategory,
  SelectedAddonSummary,
  WhatsAppTemplateType,
} from './src/types.ts';

const PORT = 3000;

const VALID_STATUSES: OrderStatus[] = [
  'order_received',
  'waiting_for_cleaning',
  'cleaning_in_progress',
  'quality_checking',
  'ready_for_pickup',
  'completed',
];

const VALID_CATEGORIES = new Set(['shoes', 'bag', 'hat', 'helmet']);

function hashSecret(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function timingSafeEqualsText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getAdminAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return 'env';
  }
  const existing = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get() as { id: number } | undefined;
  return existing ? 'claimed' : 'unclaimed';
}

function createAdminSession(): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(now.toISOString());
  db.prepare('INSERT INTO admin_sessions (token, created_at, expires_at) VALUES (?, ?, ?)').run(
    token,
    now.toISOString(),
    expires.toISOString(),
  );
  return token;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  const now = new Date().toISOString();
  const row = db
    .prepare('SELECT token FROM admin_sessions WHERE token = ? AND expires_at > ?')
    .get(token, now) as { token: string } | undefined;
  return Boolean(row);
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!isTokenValid(token)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function generateUniqueOrderId(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  for (let i = 0; i < 8; i++) {
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidate = `PF-${yy}${mm}${dd}-${suffix}`;
    const exists = db.prepare('SELECT id FROM orders WHERE id = ?').get(candidate);
    if (!exists) return candidate;
  }
  return `PF-${yy}${mm}${dd}-${Date.now().toString().slice(-4)}`;
}

function mapServiceRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    category: String(row.category) as ProductCategory,
    name: String(row.name),
    description: String(row.description),
    price: Number(row.price),
    duration_label: String(row.duration_label),
    is_placeholder_price: Boolean(row.is_placeholder_price),
    active: Boolean(row.active),
    updated_at: String(row.updated_at),
  };
}

function mapAddonRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    category: String(row.category) as ProductCategory,
    name: String(row.name),
    price: Number(row.price),
    active: Boolean(row.active),
    updated_at: String(row.updated_at),
  };
}

function parseAddonsJson(raw: unknown): SelectedAddonSummary[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      id: String(item.id || ''),
      name: String(item.name || ''),
      price: Number(item.price || 0),
    }));
  } catch {
    return [];
  }
}

function mapOrderRow(row: Record<string, unknown>): OrderRecord {
  return {
    id: String(row.id),
    customer_name: String(row.customer_name),
    whatsapp_phone: String(row.whatsapp_phone),
    product_category: String(row.product_category) as ProductCategory,
    service_id: String(row.service_id),
    service_name: String(row.service_name),
    unit_price: Number(row.unit_price),
    addons_total: Number(row.addons_total || 0),
    addons: parseAddonsJson(row.addons_json),
    quantity: Number(row.quantity),
    estimated_total: Number(row.estimated_total),
    final_price: row.final_price !== null && row.final_price !== undefined ? Number(row.final_price) : null,
    notes: String(row.notes || ''),
    dropoff_date: String(row.dropoff_date),
    dropoff_time: String(row.dropoff_time),
    fulfillment_method: row.fulfillment_method === 'pickup' ? 'pickup' : 'drop-off',
    pickup_location: String(row.pickup_location || ''),
    status: String(row.status) as OrderStatus,
    payment_status: row.payment_status === 'paid' ? 'paid' : 'unpaid',
    loyalty_points_earned: Number(row.loyalty_points_earned || 0),
    whatsapp_dispatch_status: String(row.whatsapp_dispatch_status || 'awaiting_api_config'),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    paid_at: row.paid_at ? String(row.paid_at) : null,
  };
}

function getLocalDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function getStatusNotificationTemplate(status: OrderStatus): WhatsAppTemplateType | null {
  switch (status) {
    case 'order_received':
      return 'order_received';
    case 'cleaning_in_progress':
      return 'cleaning_in_progress';
    case 'ready_for_pickup':
      return 'ready_for_pickup';
    case 'completed':
      return 'order_completed';
    default:
      return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // --- PUBLIC ROUTES ---

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'pure-fact' });
  });

  app.get('/api/services', (_req, res) => {
    const serviceRows = db
      .prepare('SELECT * FROM services WHERE active = 1 ORDER BY sort_order ASC, price ASC')
      .all() as Array<Record<string, unknown>>;
    const addonRows = db
      .prepare('SELECT * FROM service_addons WHERE active = 1 ORDER BY sort_order ASC, price ASC')
      .all() as Array<Record<string, unknown>>;
    res.json({
      services: serviceRows.map(mapServiceRow),
      addons: addonRows.map(mapAddonRow),
    });
  });

  app.get('/api/settings/public', (_req, res) => {
    const settings = getPublicSettings();
    const waConfig = getWhatsAppConfigStatus();
    res.json({
      settings: {
        whatsapp_business_number: waConfig.businessNumber,
        instagram_handle: settings.instagram_handle || '@purefact.care',
        operating_hours: settings.operating_hours || 'Mon - Sat · 09:00 - 19:00 WIB',
        business_address: settings.business_address || 'FEB UI Campus Area, Universitas Indonesia, Depok',
        promo_notice: settings.promo_notice || '',
        is_placeholder_contact: settings.is_placeholder_contact !== 'false',
      },
      whatsapp: {
        cloudApiConfigured: waConfig.cloudApiConfigured,
        businessNumber: waConfig.businessNumber,
        isPlaceholderNumber: waConfig.isPlaceholderNumber,
      },
    });
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const body = req.body ?? {};
      const customerName = typeof body.customer_name === 'string' ? body.customer_name.trim() : '';
      const rawPhone = typeof body.whatsapp_phone === 'string' ? body.whatsapp_phone.trim() : '';
      const normalizedPhone = normalizeIndonesianPhone(rawPhone);
      const serviceId = typeof body.service_id === 'string' ? body.service_id.trim() : '';
      const rawAddonIds: string[] = Array.isArray(body.addon_ids)
        ? body.addon_ids.filter((id: unknown): id is string => typeof id === 'string')
        : [];
      const quantity = Number(body.quantity);
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 600) : '';
      const dropoffDate = typeof body.dropoff_date === 'string' ? body.dropoff_date.trim() : '';
      const dropoffTime = typeof body.dropoff_time === 'string' ? body.dropoff_time.trim() : '';
      const fulfillmentMethod = body.fulfillment_method === 'pickup' ? 'pickup' : 'drop-off';
      const pickupLocation = typeof body.pickup_location === 'string' ? body.pickup_location.trim().slice(0, 200) : '';

      if (customerName.length < 2 || customerName.length > 100) {
        res.status(400).json({ error: 'Please enter a valid customer name (2-100 characters).' });
        return;
      }
      if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
        res.status(400).json({ error: 'Please enter a valid WhatsApp phone number (e.g., 081234567890).' });
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        res.status(400).json({ error: 'Quantity must be a whole number between 1 and 50.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dropoffDate)) {
        res.status(400).json({ error: 'Please select a valid preferred date (YYYY-MM-DD).' });
        return;
      }
      if (!dropoffTime || dropoffTime.length > 40) {
        res.status(400).json({ error: 'Please select a preferred drop-off or pickup time slot.' });
        return;
      }
      if (fulfillmentMethod === 'pickup' && pickupLocation.length < 3) {
        res.status(400).json({ error: 'Please enter a pickup location around FEB UI / Depok.' });
        return;
      }

      const service = db
        .prepare('SELECT * FROM services WHERE id = ? AND active = 1')
        .get(serviceId) as Record<string, unknown> | undefined;
      if (!service) {
        res.status(400).json({ error: 'Selected cleaning service was not found or is inactive.' });
        return;
      }

      const serviceCategory = String(service.category);
      const uniqueAddonIds = Array.from(new Set(rawAddonIds));
      const selectedAddons: SelectedAddonSummary[] = [];
      let addonsTotal = 0;

      if (uniqueAddonIds.length > 0) {
        const lookupAddon = db.prepare(
          'SELECT id, name, price FROM service_addons WHERE id = ? AND category = ? AND active = 1',
        );
        for (const addonId of uniqueAddonIds) {
          const addonRow = lookupAddon.get(addonId, serviceCategory) as
            | { id: string; name: string; price: number }
            | undefined;
          if (!addonRow) {
            res.status(400).json({ error: 'One or more selected additional treatments are invalid.' });
            return;
          }
          selectedAddons.push({
            id: String(addonRow.id),
            name: String(addonRow.name),
            price: Number(addonRow.price),
          });
          addonsTotal += Number(addonRow.price);
        }
      }

      const unitPrice = Number(service.price);
      const estimatedTotal = (unitPrice + addonsTotal) * quantity;
      const orderId = generateUniqueOrderId();
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO orders (
          id, customer_name, whatsapp_phone, product_category, service_id, service_name,
          unit_price, addons_total, addons_json, quantity, estimated_total, final_price, notes,
          dropoff_date, dropoff_time, fulfillment_method, pickup_location, status, payment_status,
          loyalty_points_earned, whatsapp_dispatch_status, created_at, updated_at, paid_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        orderId,
        customerName,
        normalizedPhone,
        serviceCategory,
        String(service.id),
        String(service.name),
        unitPrice,
        addonsTotal,
        JSON.stringify(selectedAddons),
        quantity,
        estimatedTotal,
        estimatedTotal,
        notes,
        dropoffDate,
        dropoffTime,
        fulfillmentMethod,
        pickupLocation,
        'order_received',
        'unpaid',
        0,
        'awaiting_api_config',
        now,
        now,
        null,
      );

      db.prepare(`
        INSERT INTO order_status_history (order_id, status, note, changed_at)
        VALUES (?, ?, ?, ?)
      `).run(orderId, 'order_received', 'Online booking submitted by customer.', now);

      const createdRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>;
      const createdOrder = mapOrderRow(createdRow);
      const waResult = await dispatchWhatsAppNotification(createdOrder, 'booking_confirmation');

      const settings = getPublicSettings();
      const waConfig = getWhatsAppConfigStatus();
      const addonsLabel =
        selectedAddons.length > 0 ? ` (+ ${selectedAddons.map((a) => a.name).join(', ')})` : '';
      const customerToBizMessage = [
        `Hello PURE-FACT! I just placed an online cleaning booking:`,
        `Order ID: ${createdOrder.id}`,
        `Name: ${createdOrder.customer_name}`,
        `Service: ${createdOrder.service_name}${addonsLabel} (Qty: ${createdOrder.quantity})`,
        `Estimated Total: Rp ${createdOrder.estimated_total.toLocaleString('id-ID')}`,
        `Schedule: ${createdOrder.dropoff_date} · ${createdOrder.dropoff_time} (Store Drop-off & Pickup)`,
      ].join('\n');

      const businessClickToChatUrl = buildClickToChatUrl(
        waConfig.businessNumber || settings.whatsapp_business_number || '6281200000000',
        customerToBizMessage,
      );

      res.status(201).json({
        order: {
          ...createdOrder,
          whatsapp_dispatch_status: waResult.deliveryStatus,
        },
        whatsapp: {
          deliveryMode: waResult.deliveryMode,
          deliveryStatus: waResult.deliveryStatus,
          confirmationMessage: waResult.messageBody,
          customerClickToChatUrl: waResult.clickToChatUrl,
          businessClickToChatUrl,
          cloudApiConfigured: waConfig.cloudApiConfigured,
        },
      });
    } catch (error) {
      console.error('Error creating order:', error);
      res.status(500).json({ error: 'Unable to submit booking right now. Please try again.' });
    }
  });

  app.get('/api/orders/track/:orderId', (req, res) => {
    const rawId = String(req.params.orderId || '').trim().toUpperCase();
    if (!rawId) {
      res.status(400).json({ error: 'Order ID is required.' });
      return;
    }

    const row = db.prepare('SELECT * FROM orders WHERE UPPER(id) = ?').get(rawId) as
      | Record<string, unknown>
      | undefined;

    if (!row) {
      res.status(404).json({ error: `No order found matching ID "${rawId}". Please check your Order ID.` });
      return;
    }

    const order = mapOrderRow(row);
    const history = db
      .prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC')
      .all(order.id);

    const loyaltyRow = db
      .prepare(
        'SELECT COALESCE(SUM(loyalty_points_earned), 0) AS pts FROM orders WHERE whatsapp_phone = ? AND status = ? AND payment_status = ?',
      )
      .get(order.whatsapp_phone, 'completed', 'paid') as { pts: number };

    res.json({
      order: {
        id: order.id,
        customer_name: order.customer_name,
        product_category: order.product_category,
        service_name: order.service_name,
        unit_price: order.unit_price,
        addons_total: order.addons_total,
        addons: order.addons,
        quantity: order.quantity,
        estimated_total: order.estimated_total,
        final_price: order.final_price,
        dropoff_date: order.dropoff_date,
        dropoff_time: order.dropoff_time,
        fulfillment_method: order.fulfillment_method,
        status: order.status,
        payment_status: order.payment_status,
        loyalty_points_earned: order.loyalty_points_earned,
        created_at: order.created_at,
        updated_at: order.updated_at,
        customer_total_points: Number(loyaltyRow.pts || 0),
        history,
      },
    });
  });

  app.get('/api/loyalty/:phone', (req, res) => {
    const normalized = normalizeIndonesianPhone(String(req.params.phone || ''));
    if (normalized.length < 10) {
      res.status(400).json({ error: 'Please provide a valid WhatsApp phone number.' });
      return;
    }

    const orders = db
      .prepare(
        'SELECT id, service_name, status, payment_status, loyalty_points_earned, created_at FROM orders WHERE whatsapp_phone = ? ORDER BY created_at DESC',
      )
      .all(normalized) as Array<{
      id: string;
      service_name: string;
      status: OrderStatus;
      payment_status: PaymentStatus;
      loyalty_points_earned: number;
      created_at: string;
    }>;

    const totalPoints = orders
      .filter((o) => o.status === 'completed' && o.payment_status === 'paid')
      .reduce((sum, o) => sum + Number(o.loyalty_points_earned || 0), 0);

    const completedOrders = orders.filter((o) => o.status === 'completed').length;
    const activeOrders = orders.filter((o) => o.status !== 'completed').length;

    res.json({
      loyalty: {
        phone: normalized,
        totalPoints,
        completedOrders,
        activeOrders,
        orders,
      },
    });
  });

  app.get('/api/reviews', (_req, res) => {
    const reviews = db
      .prepare('SELECT * FROM reviews ORDER BY created_at DESC LIMIT 24')
      .all() as Array<Record<string, unknown>>;

    res.json({
      reviews: reviews.map((r) => ({
        id: Number(r.id),
        customer_name: String(r.customer_name),
        order_id: r.order_id ? String(r.order_id) : null,
        service_category: String(r.service_category),
        rating: Number(r.rating),
        comment: String(r.comment),
        verified_order: Boolean(r.verified_order),
        created_at: String(r.created_at),
      })),
    });
  });

  app.post('/api/reviews', (req, res) => {
    const body = req.body ?? {};
    const customerName = typeof body.customer_name === 'string' ? body.customer_name.trim() : '';
    const orderIdRaw = typeof body.order_id === 'string' ? body.order_id.trim().toUpperCase() : '';
    const serviceCategory = typeof body.service_category === 'string' ? body.service_category.trim() : 'shoes';
    const rating = Number(body.rating);
    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';

    if (customerName.length < 2 || customerName.length > 80) {
      res.status(400).json({ error: 'Please enter your name (2-80 characters).' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }
    if (comment.length < 8 || comment.length > 500) {
      res.status(400).json({ error: 'Please write a short review (8-500 characters).' });
      return;
    }
    if (!VALID_CATEGORIES.has(serviceCategory)) {
      res.status(400).json({ error: 'Invalid service category.' });
      return;
    }

    let verifiedOrder = 0;
    let storedOrderId: string | null = null;
    if (orderIdRaw) {
      const matched = db.prepare('SELECT id FROM orders WHERE UPPER(id) = ?').get(orderIdRaw) as
        | { id: string }
        | undefined;
      if (!matched) {
        res.status(400).json({ error: `Order ID "${orderIdRaw}" was not found. Leave blank or enter a valid Order ID.` });
        return;
      }
      verifiedOrder = 1;
      storedOrderId = matched.id;
    }

    const now = new Date().toISOString();
    const result = db
      .prepare(
        'INSERT INTO reviews (customer_name, order_id, service_category, rating, comment, verified_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(customerName, storedOrderId, serviceCategory, rating, comment, verifiedOrder, now);

    const created = db.prepare('SELECT * FROM reviews WHERE id = ?').get(result.lastInsertRowid) as Record<
      string,
      unknown
    >;

    res.status(201).json({
      review: {
        id: Number(created.id),
        customer_name: String(created.customer_name),
        order_id: created.order_id ? String(created.order_id) : null,
        service_category: String(created.service_category),
        rating: Number(created.rating),
        comment: String(created.comment),
        verified_order: Boolean(created.verified_order),
        created_at: String(created.created_at),
      },
    });
  });

  // --- ADMIN AUTHENTICATION ROUTES ---

  app.get('/api/admin/auth/status', (req, res) => {
    const mode = getAdminAuthMode();
    const token = extractBearerToken(req);
    const authenticated = isTokenValid(token);
    res.json({
      mode,
      configured: mode !== 'unclaimed',
      authenticated,
    });
  });

  app.post('/api/admin/auth/claim', (req, res) => {
    const mode = getAdminAuthMode();
    if (mode !== 'unclaimed') {
      res.status(409).json({ error: 'Admin password has already been configured.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashSecret(password, salt);
    const now = new Date().toISOString();

    try {
      db.prepare('INSERT INTO admin_credentials (id, password_hash, salt, claimed_at) VALUES (1, ?, ?, ?)').run(
        passwordHash,
        salt,
        now,
      );
    } catch {
      res.status(409).json({ error: 'Admin password has already been claimed.' });
      return;
    }

    const token = createAdminSession();
    res.status(201).json({ token, mode: 'claimed' });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const mode = getAdminAuthMode();
    if (mode === 'unclaimed') {
      res.status(409).json({ error: 'Please complete first-run admin password setup first.' });
      return;
    }

    let valid = false;
    if (mode === 'env') {
      const expected = process.env.ADMIN_PASSCODE?.trim() || '';
      valid = timingSafeEqualsText(password, expected);
    } else {
      const cred = db.prepare('SELECT password_hash, salt FROM admin_credentials WHERE id = 1').get() as
        | { password_hash: string; salt: string }
        | undefined;
      if (cred) {
        const candidateHash = hashSecret(password, cred.salt);
        valid = timingSafeEqualsText(candidateHash, cred.password_hash);
      }
    }

    if (!valid) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    const token = createAdminSession();
    res.json({ token, mode });
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    }
    res.json({ ok: true });
  });

  // --- PROTECTED ADMIN ROUTES ---

  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const rawOrders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as Array<Record<string, unknown>>;
    const allOrders = rawOrders.map(mapOrderRow);
    const todayDate = getLocalDateKey(new Date());

    const statusBreakdown: Record<OrderStatus, number> = {
      order_received: 0,
      waiting_for_cleaning: 0,
      cleaning_in_progress: 0,
      quality_checking: 0,
      ready_for_pickup: 0,
      completed: 0,
    };

    let todayRealizedRevenue = 0;
    let todayPaidTransactions = 0;
    let todayIncomingOrders = 0;
    let activeProcessingOrders = 0;
    let completedOrdersTotal = 0;
    let totalRealizedRevenue = 0;
    let pendingPipelineValue = 0;
    let pendingUnpaidCount = 0;

    const dailyMap = new Map<string, { revenue: number; transactions: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = getLocalDateKey(d);
      dailyMap.set(key, { revenue: 0, transactions: 0 });
    }

    const paidOrders: OrderRecord[] = [];

    for (const order of allOrders) {
      if (order.status in statusBreakdown) {
        statusBreakdown[order.status] += 1;
      }

      const createdDate = getLocalDateKey(new Date(order.created_at));
      if (createdDate === todayDate) {
        todayIncomingOrders += 1;
      }

      if (order.status !== 'completed') {
        activeProcessingOrders += 1;
      } else {
        completedOrdersTotal += 1;
      }

      const effectivePrice = Number(order.final_price ?? order.estimated_total ?? 0);

      if (order.status === 'completed' && order.payment_status === 'paid') {
        totalRealizedRevenue += effectivePrice;
        paidOrders.push(order);

        const paidDate = order.paid_at ? getLocalDateKey(new Date(order.paid_at)) : getLocalDateKey(new Date(order.updated_at));
        if (paidDate === todayDate) {
          todayRealizedRevenue += effectivePrice;
          todayPaidTransactions += 1;
        }
        if (dailyMap.has(paidDate)) {
          const entry = dailyMap.get(paidDate)!;
          entry.revenue += effectivePrice;
          entry.transactions += 1;
        }
      } else {
        pendingPipelineValue += effectivePrice;
        pendingUnpaidCount += 1;
      }
    }

    const dailySeries: DailyRevenuePoint[] = Array.from(dailyMap.entries()).map(([date, vals]) => ({
      date,
      revenue: vals.revenue,
      transactions: vals.transactions,
    }));

    const summary: AdminDashboardSummary = {
      todayDate,
      todayRealizedRevenue,
      todayPaidTransactions,
      todayIncomingOrders,
      activeProcessingOrders,
      completedOrdersTotal,
      totalRealizedRevenue,
      pendingPipelineValue,
      pendingUnpaidCount,
      statusBreakdown,
      dailySeries,
      recentPaidTransactions: paidOrders.slice(0, 12),
      whatsappConfig: getWhatsAppConfigStatus(),
    };

    res.json({ dashboard: summary });
  });

  app.get('/api/admin/orders', requireAdmin, (req, res) => {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
    const paymentFilter = typeof req.query.payment === 'string' ? req.query.payment : 'all';
    const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const rawRows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as Array<Record<string, unknown>>;
    const rows = rawRows.map(mapOrderRow);

    const customerStats = new Map<string, { points: number; completed: number }>();
    for (const r of rows) {
      const cur = customerStats.get(r.whatsapp_phone) || { points: 0, completed: 0 };
      if (r.status === 'completed' && r.payment_status === 'paid') {
        cur.points += Number(r.loyalty_points_earned || 0);
      }
      if (r.status === 'completed') {
        cur.completed += 1;
      }
      customerStats.set(r.whatsapp_phone, cur);
    }

    const filtered = rows
      .filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter))
      .filter((r) => (paymentFilter === 'all' ? true : r.payment_status === paymentFilter))
      .filter((r) => {
        if (!search) return true;
        return (
          r.id.toLowerCase().includes(search) ||
          r.customer_name.toLowerCase().includes(search) ||
          r.whatsapp_phone.includes(search) ||
          r.service_name.toLowerCase().includes(search)
        );
      })
      .map((r) => {
        const stats = customerStats.get(r.whatsapp_phone) || { points: 0, completed: 0 };
        const history = db
          .prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC')
          .all(r.id);
        return {
          ...r,
          customer_total_points: stats.points,
          customer_completed_orders: stats.completed,
          history,
        };
      });

    res.json({ orders: filtered });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
    const orderId = String(req.params.id || '').trim();
    const existingRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as
      | Record<string, unknown>
      | undefined;
    if (!existingRow) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const existing = mapOrderRow(existingRow);

    const body = req.body ?? {};
    const nextStatus =
      typeof body.status === 'string' && VALID_STATUSES.includes(body.status as OrderStatus)
        ? (body.status as OrderStatus)
        : existing.status;

    const nextPayment: PaymentStatus =
      body.payment_status === 'paid' || body.payment_status === 'unpaid'
        ? body.payment_status
        : existing.payment_status;

    let nextFinalPrice = existing.final_price ?? existing.estimated_total;
    if (body.final_price !== undefined && body.final_price !== null && body.final_price !== '') {
      const parsed = Number(body.final_price);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100000000) {
        res.status(400).json({ error: 'Final price must be a valid non-negative number.' });
        return;
      }
      nextFinalPrice = Math.round(parsed);
    }

    const nextNotes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 600) : existing.notes;
    const statusNote = typeof body.status_note === 'string' ? body.status_note.trim().slice(0, 250) : '';
    const notifyWhatsapp = body.notify_whatsapp !== false;

    const now = new Date().toISOString();

    let paidAt = existing.paid_at;
    if (nextPayment === 'paid' && !paidAt) {
      paidAt = now;
    } else if (nextPayment === 'unpaid') {
      paidAt = null;
    }

    const loyaltyPointsEarned =
      nextStatus === 'completed' && nextPayment === 'paid' ? Math.max(1, Math.floor(nextFinalPrice / 10000)) : 0;

    db.prepare(`
      UPDATE orders
      SET status = ?, payment_status = ?, final_price = ?, notes = ?,
          loyalty_points_earned = ?, updated_at = ?, paid_at = ?
      WHERE id = ?
    `).run(nextStatus, nextPayment, nextFinalPrice, nextNotes, loyaltyPointsEarned, now, paidAt, orderId);

    if (nextStatus !== existing.status) {
      db.prepare(`
        INSERT INTO order_status_history (order_id, status, note, changed_at)
        VALUES (?, ?, ?, ?)
      `).run(orderId, nextStatus, statusNote || `Status updated by admin to ${nextStatus.replace(/_/g, ' ')}.`, now);
    }

    const updatedRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>;
    const updatedOrder = mapOrderRow(updatedRow);

    let whatsappResult = null;
    const templateType = getStatusNotificationTemplate(nextStatus);
    if (notifyWhatsapp && nextStatus !== existing.status && templateType) {
      whatsappResult = await dispatchWhatsAppNotification(updatedOrder, templateType);
    }

    res.json({
      order: updatedOrder,
      whatsapp: whatsappResult,
    });
  });

  app.get('/api/admin/whatsapp/logs', requireAdmin, (_req, res) => {
    const logs = db
      .prepare('SELECT * FROM whatsapp_logs ORDER BY created_at DESC LIMIT 50')
      .all() as Array<Record<string, unknown>>;

    res.json({
      config: getWhatsAppConfigStatus(),
      logs: logs.map((l) => ({
        id: Number(l.id),
        order_id: String(l.order_id),
        template_type: String(l.template_type),
        recipient_phone: String(l.recipient_phone),
        message_body: String(l.message_body),
        delivery_mode: String(l.delivery_mode),
        delivery_status: String(l.delivery_status),
        provider_response: l.provider_response ? String(l.provider_response) : null,
        created_at: String(l.created_at),
        click_to_chat_url: buildClickToChatUrl(String(l.recipient_phone), String(l.message_body)),
      })),
    });
  });

  app.post('/api/admin/whatsapp/send', requireAdmin, async (req, res) => {
    const orderId = typeof req.body?.order_id === 'string' ? req.body.order_id.trim() : '';
    const templateType = typeof req.body?.template_type === 'string' ? req.body.template_type : '';
    const allowedTemplates: WhatsAppTemplateType[] = [
      'booking_confirmation',
      'order_received',
      'cleaning_in_progress',
      'ready_for_pickup',
      'order_completed',
    ];

    if (!allowedTemplates.includes(templateType as WhatsAppTemplateType)) {
      res.status(400).json({ error: 'Invalid WhatsApp message template.' });
      return;
    }

    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const result = await dispatchWhatsAppNotification(mapOrderRow(row), templateType as WhatsAppTemplateType);
    res.json({ whatsapp: result });
  });

  app.get('/api/admin/services', requireAdmin, (_req, res) => {
    const serviceRows = db.prepare('SELECT * FROM services ORDER BY sort_order ASC, price ASC').all() as Array<
      Record<string, unknown>
    >;
    const addonRows = db.prepare('SELECT * FROM service_addons ORDER BY sort_order ASC, price ASC').all() as Array<
      Record<string, unknown>
    >;
    res.json({
      services: serviceRows.map(mapServiceRow),
      addons: addonRows.map(mapAddonRow),
    });
  });

  app.post('/api/admin/services', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const price = Number(body.price);
    const durationLabel = typeof body.duration_label === 'string' ? body.duration_label.trim() : '2 Days';
    const isPlaceholderPrice = body.is_placeholder_price === true ? 1 : 0;

    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Invalid product category.' });
      return;
    }
    if (name.length < 3 || name.length > 100) {
      res.status(400).json({ error: 'Service name must be 3-100 characters.' });
      return;
    }
    if (description.length < 6 || description.length > 300) {
      res.status(400).json({ error: 'Description must be 6-300 characters.' });
      return;
    }
    if (!Number.isFinite(price) || price < 0 || price > 50000000) {
      res.status(400).json({ error: 'Price must be a valid non-negative integer.' });
      return;
    }

    const id = `${category}-${crypto.randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();
    const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_sort FROM services').get() as {
      max_sort: number;
    };

    db.prepare(`
      INSERT INTO services (
        id, category, name, description, price, duration_label,
        is_placeholder_price, is_bundle, promo_badge, active, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, 1, ?, ?)
    `).run(
      id,
      category,
      name,
      description,
      Math.round(price),
      durationLabel || '2 Days',
      isPlaceholderPrice,
      Number(maxSort.max_sort) + 1,
      now,
    );

    const created = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ service: mapServiceRow(created) });
  });

  app.patch('/api/admin/services/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '').trim();
    const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }

    const body = req.body ?? {};
    const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : String(existing.name);
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim()
        : String(existing.description);
    const price =
      body.price !== undefined && Number.isFinite(Number(body.price)) && Number(body.price) >= 0
        ? Math.round(Number(body.price))
        : Number(existing.price);
    const durationLabel =
      typeof body.duration_label === 'string' && body.duration_label.trim()
        ? body.duration_label.trim()
        : String(existing.duration_label);
    const isPlaceholderPrice =
      typeof body.is_placeholder_price === 'boolean'
        ? body.is_placeholder_price
          ? 1
          : 0
        : Number(existing.is_placeholder_price);
    const active = typeof body.active === 'boolean' ? (body.active ? 1 : 0) : Number(existing.active);
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE services
      SET name = ?, description = ?, price = ?, duration_label = ?,
          is_placeholder_price = ?, active = ?, updated_at = ?
      WHERE id = ?
    `).run(name, description, price, durationLabel, isPlaceholderPrice, active, now, id);

    const updated = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ service: mapServiceRow(updated) });
  });

  app.post('/api/admin/addons', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const price = Number(body.price);

    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Invalid product category.' });
      return;
    }
    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Treatment name must be 2-100 characters.' });
      return;
    }
    if (!Number.isFinite(price) || price < 0 || price > 50000000) {
      res.status(400).json({ error: 'Price must be a valid non-negative integer.' });
      return;
    }

    const id = `${category}-addon-${crypto.randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();
    const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_sort FROM service_addons').get() as {
      max_sort: number;
    };

    db.prepare(`
      INSERT INTO service_addons (id, category, name, price, active, sort_order, updated_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
    `).run(id, category, name, Math.round(price), Number(maxSort.max_sort) + 1, now);

    const created = db.prepare('SELECT * FROM service_addons WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ addon: mapAddonRow(created) });
  });

  app.patch('/api/admin/addons/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '').trim();
    const existing = db.prepare('SELECT * FROM service_addons WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Additional treatment not found.' });
      return;
    }

    const body = req.body ?? {};
    const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : String(existing.name);
    const price =
      body.price !== undefined && Number.isFinite(Number(body.price)) && Number(body.price) >= 0
        ? Math.round(Number(body.price))
        : Number(existing.price);
    const active = typeof body.active === 'boolean' ? (body.active ? 1 : 0) : Number(existing.active);
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE service_addons
      SET name = ?, price = ?, active = ?, updated_at = ?
      WHERE id = ?
    `).run(name, price, active, now, id);

    const updated = db.prepare('SELECT * FROM service_addons WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ addon: mapAddonRow(updated) });
  });

  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    const settings = getPublicSettings();
    res.json({
      settings: {
        whatsapp_business_number: settings.whatsapp_business_number || '6281200000000',
        instagram_handle: settings.instagram_handle || '@purefact.care',
        operating_hours: settings.operating_hours || 'Mon - Sat · 09:00 - 19:00 WIB',
        business_address: settings.business_address || 'FEB UI Campus Area, Universitas Indonesia, Depok',
        promo_notice: settings.promo_notice || '',
        is_placeholder_contact: settings.is_placeholder_contact !== 'false',
      },
    });
  });

  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const allowedKeys = [
      'whatsapp_business_number',
      'instagram_handle',
      'operating_hours',
      'business_address',
      'promo_notice',
      'is_placeholder_contact',
    ];

    const upsert = db.prepare(`
      INSERT INTO business_settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);

    for (const key of allowedKeys) {
      if (body[key] !== undefined) {
        let val = String(body[key]).trim().slice(0, 300);
        if (key === 'whatsapp_business_number') {
          val = normalizeIndonesianPhone(val) || '6281200000000';
        }
        if (key === 'is_placeholder_contact') {
          val = body[key] === true || body[key] === 'true' ? 'true' : 'false';
        }
        upsert.run(key, val);
      }
    }

    const updated = getPublicSettings();
    res.json({
      settings: {
        whatsapp_business_number: updated.whatsapp_business_number,
        instagram_handle: updated.instagram_handle,
        operating_hours: updated.operating_hours,
        business_address: updated.business_address,
        promo_notice: updated.promo_notice,
        is_placeholder_contact: updated.is_placeholder_contact !== 'false',
      },
    });
  });

  // --- VITE / STATIC FRONTEND SERVING ---

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build artifacts not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PURE-FACT server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
