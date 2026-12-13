import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && fs.existsSync(path.resolve(DIST_DIR, 'index.html')));
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_EMAIL = 'business767875@gmail.com';
const SERAI_NAURANG_CENTER = { lat: 32.8258, lng: 70.7811 };
const SERVICE_RADIUS_KM = 25;
const PRICE_PER_KM_PKR = 100;

type UserRole = 'admin' | 'rider' | 'customer';
type VehicleType = 'motorcycle' | 'rickshaw';
type OrderStatus =
  | 'pending'
  | 'scheduled_daytime'
  | 'assigned'
  | 'picked_up'
  | 'on_the_way'
  | 'completed'
  | 'cancelled';

interface StoredUser {
  id: string;
  name: string;
  phone: string;
  phoneNormalized: string;
  address: string;
  passwordHash: string;
  role: 'customer';
  createdAt: number;
}

interface StoredRider {
  id: string;
  name: string;
  phone: string;
  phoneNormalized: string;
  passwordHash: string;
  vehicleType: VehicleType;
  active: boolean;
  lat: number;
  lng: number;
  locationUpdatedAt: number;
  createdAt: number;
  updatedAt: number;
}

interface StoredOrder {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  category: string;
  itemsText: string;
  items: string[];
  vehicleType: VehicleType;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  distanceKm: number;
  deliveryFeePkr: number;
  notes: string;
  scheduledForDaytime: boolean;
  status: OrderStatus;
  assignedRiderId: string | null;
  assignedRiderName: string | null;
  assignedRiderPhone: string | null;
  assignedRiderVehicle: VehicleType | null;
  riderLat: number | null;
  riderLng: number | null;
  riderLocationUpdatedAt: number | null;
  completedByRiderId: string | null;
  completedByRiderName: string | null;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

interface StoredChatMessage {
  id: string;
  channelType: 'rider_fleet' | 'direct_support';
  participantId: string;
  participantName: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  messageType: 'text' | 'voice';
  text: string;
  audioDataUrl: string | null;
  audioDurationSec: number | null;
  createdAt: number;
}

interface StoreData {
  adminCredentialHash: string | null;
  users: StoredUser[];
  riders: StoredRider[];
  orders: StoredOrder[];
  chatMessages: StoredChatMessage[];
}

interface SessionPayload {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  exp: number;
}

interface AuthedRequest extends Request {
  user?: SessionPayload;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function ensureStoreLoaded(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = {
      adminCredentialHash: null,
      users: [],
      riders: [],
      orders: [],
      chatMessages: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      adminCredentialHash: parsed.adminCredentialHash ?? null,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      riders: Array.isArray(parsed.riders) ? parsed.riders : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
    };
  } catch {
    return {
      adminCredentialHash: null,
      users: [],
      riders: [],
      orders: [],
      chatMessages: [],
    };
  }
}

const store: StoreData = ensureStoreLoaded();

function saveStore() {
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D+/g, '');
  if (digits.startsWith('92') && digits.length >= 12) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.id || !parsed.role || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function isDaytimeDeliveryOpen(): boolean {
  const hour = new Date().getHours();
  return hour >= 7 && hour < 18;
}

function sanitizeRider(r: StoredRider) {
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    vehicleType: r.vehicleType,
    active: r.active,
    lat: r.lat,
    lng: r.lng,
    locationUpdatedAt: r.locationUpdatedAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

function isAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE?.trim() || store.adminCredentialHash);
}

function verifyAdminPassword(pass: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(pass);
    const b = Buffer.from(envPass);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (store.adminCredentialHash) {
    return verifyPassword(pass, store.adminCredentialHash);
  }
  return false;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(self)');
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  const authRateMap = new Map<string, { count: number; resetAt: number }>();
  function isRateLimited(bucketKey: string, maxRequests = 12, windowMs = 15 * 60 * 1000): boolean {
    const now = Date.now();
    const entry = authRateMap.get(bucketKey);
    if (!entry || entry.resetAt <= now) {
      authRateMap.set(bucketKey, { count: 1, resetAt: now + windowMs });
      return false;
    }
    if (entry.count >= maxRequests) {
      return true;
    }
    entry.count += 1;
    return false;
  }

  function isSessionAccountActive(user: SessionPayload): boolean {
    if (user.role === 'admin') return isAdminConfigured();
    if (user.role === 'rider') return store.riders.some((r) => r.id === user.id);
    return store.users.some((u) => u.id === user.id);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  interface ConnectedClient {
    ws: WebSocket;
    user: SessionPayload;
  }
  const wsClients = new Set<ConnectedClient>();

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname !== '/ws') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const token = url.searchParams.get('token') || '';
    const user = verifyToken(token);
    if (!user || !isSessionAccountActive(user)) {
      ws.close(1008, 'Unauthorized');
      return;
    }
    const client: ConnectedClient = { ws, user };
    wsClients.add(client);

    ws.on('close', () => {
      wsClients.delete(client);
    });
  });

  function broadcastEvent(
    eventType: string,
    payload: unknown,
    predicate: (u: SessionPayload) => boolean
  ) {
    const msg = JSON.stringify({ type: eventType, payload });
    for (const c of wsClients) {
      if (
        c.ws.readyState === WebSocket.OPEN &&
        c.user.exp > Date.now() &&
        isSessionAccountActive(c.user) &&
        predicate(c.user)
      ) {
        c.ws.send(msg);
      }
    }
  }

  function disconnectUserSockets(userId: string) {
    for (const c of wsClients) {
      if (c.user.id === userId) {
        c.ws.close(1008, 'Account revoked');
        wsClients.delete(c);
      }
    }
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const user = verifyToken(token);
    if (!user || !isSessionAccountActive(user)) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    req.user = user;
    next();
  }

  // --- Auth Endpoints ---
  app.get('/api/auth/admin-status', (_req, res) => {
    res.json({ adminConfigured: isAdminConfigured() });
  });

  app.post('/api/auth/claim-admin', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`claim:${ip}`, 8)) {
      res.status(429).json({ error: 'Too many attempts. Please try again later.' });
      return;
    }
    if (isAdminConfigured()) {
      res.status(409).json({ error: 'Admin password is already configured.' });
      return;
    }
    const { password } = req.body as { password?: string };
    if (typeof password !== 'string' || password.trim().length < 4) {
      res.status(400).json({ error: 'Password must be at least 4 characters.' });
      return;
    }
    store.adminCredentialHash = hashPassword(password.trim());
    saveStore();

    const user: SessionPayload = {
      id: 'admin',
      name: 'Serai Naurang Admin',
      phone: '0341 4453604',
      role: 'admin',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    res.json({
      token: signToken(user),
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: ADMIN_EMAIL,
        address: 'Serai Naurang Hub',
        role: 'admin' as const,
      },
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`reg:${ip}`, 10)) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
      return;
    }
    const { name, phone, address, password } = req.body as {
      name?: string;
      phone?: string;
      address?: string;
      password?: string;
    };

    const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
    const cleanPhoneRaw = typeof phone === 'string' ? phone.trim().slice(0, 30) : '';
    const phoneNormalized = normalizePhone(cleanPhoneRaw);
    const cleanAddress = typeof address === 'string' ? address.trim().slice(0, 300) : 'Serai Naurang';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (cleanName.length < 2 || phoneNormalized.length < 7 || cleanPassword.length < 4) {
      res.status(400).json({
        error: 'Valid name, mobile number, and password (min 4 characters) are required.',
      });
      return;
    }

    const existsUser = store.users.some((u) => u.phoneNormalized === phoneNormalized);
    const existsRider = store.riders.some((r) => r.phoneNormalized === phoneNormalized);
    if (existsUser || existsRider) {
      res.status(409).json({ error: 'An account with this mobile number already exists. Please login.' });
      return;
    }

    const newUser: StoredUser = {
      id: `cust_${crypto.randomUUID().slice(0, 12)}`,
      name: cleanName,
      phone: cleanPhoneRaw,
      phoneNormalized,
      address: cleanAddress || 'Serai Naurang',
      passwordHash: hashPassword(cleanPassword),
      role: 'customer',
      createdAt: Date.now(),
    };
    store.users.push(newUser);
    saveStore();

    const session: SessionPayload = {
      id: newUser.id,
      name: newUser.name,
      phone: newUser.phone,
      role: 'customer',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    res.status(201).json({
      token: signToken(session),
      user: {
        id: newUser.id,
        name: newUser.name,
        phone: newUser.phone,
        address: newUser.address,
        role: 'customer' as const,
      },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    const { identifier, password } = req.body as {
      identifier?: string;
      password?: string;
    };
    const rawId = typeof identifier === 'string' ? identifier.trim() : '';
    const cleanPass = typeof password === 'string' ? password : '';

    if (!rawId || !cleanPass) {
      res.status(400).json({ error: 'Phone number and password are required.' });
      return;
    }

    if (isRateLimited(`login:${ip}:${rawId.toLowerCase()}`, 12)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes and try again.' });
      return;
    }

    const lowerId = rawId.toLowerCase();
    // 1. Check Admin (exact Admin Email only, never 'admin' shortcut)
    if (lowerId === ADMIN_EMAIL) {
      if (!isAdminConfigured() || !verifyAdminPassword(cleanPass)) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }
      const session: SessionPayload = {
        id: 'admin',
        name: 'Serai Naurang Admin',
        phone: '0341 4453604',
        role: 'admin',
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      };
      res.json({
        token: signToken(session),
        user: {
          id: session.id,
          name: session.name,
          phone: session.phone,
          email: ADMIN_EMAIL,
          address: 'Serai Naurang Hub',
          role: 'admin' as const,
        },
      });
      return;
    }

    const normPhone = normalizePhone(rawId);

    // 2. Check Rider (registered by Admin)
    const rider = normPhone ? store.riders.find((r) => r.phoneNormalized === normPhone) : undefined;
    if (rider) {
      if (!verifyPassword(cleanPass, rider.passwordHash)) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }
      const session: SessionPayload = {
        id: rider.id,
        name: rider.name,
        phone: rider.phone,
        role: 'rider',
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      };
      res.json({
        token: signToken(session),
        user: {
          id: rider.id,
          name: rider.name,
          phone: rider.phone,
          vehicleType: rider.vehicleType,
          address: 'Serai Naurang Fleet',
          role: 'rider' as const,
        },
      });
      return;
    }

    // 3. Check Customer
    const customer = normPhone ? store.users.find((u) => u.phoneNormalized === normPhone) : undefined;
    if (customer) {
      if (!verifyPassword(cleanPass, customer.passwordHash)) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }
      const session: SessionPayload = {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        role: 'customer',
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      };
      res.json({
        token: signToken(session),
        user: {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          address: customer.address,
          role: 'customer' as const,
        },
      });
      return;
    }

    res.status(401).json({
      error: 'Invalid credentials.',
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    if (u.role === 'admin') {
      res.json({
        user: {
          id: 'admin',
          name: 'Serai Naurang Admin',
          phone: '0341 4453604',
          email: ADMIN_EMAIL,
          address: 'Serai Naurang Hub',
          role: 'admin',
        },
      });
      return;
    }
    if (u.role === 'rider') {
      const r = store.riders.find((item) => item.id === u.id);
      if (!r) {
        res.status(401).json({ error: 'Rider account no longer exists.' });
        return;
      }
      res.json({
        user: {
          id: r.id,
          name: r.name,
          phone: r.phone,
          vehicleType: r.vehicleType,
          address: 'Serai Naurang Fleet',
          role: 'rider',
        },
      });
      return;
    }
    const cust = store.users.find((item) => item.id === u.id);
    if (!cust) {
      res.status(401).json({ error: 'Customer account not found.' });
      return;
    }
    res.json({
      user: {
        id: cust.id,
        name: cust.name,
        phone: cust.phone,
        address: cust.address,
        role: 'customer',
      },
    });
  });

  // --- Riders Fleet Endpoints (Strict Admin & Riders Only) ---
  app.get('/api/riders', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    if (u.role !== 'admin' && u.role !== 'rider') {
      res.status(403).json({ error: 'Customers cannot access full rider fleet locations.' });
      return;
    }
    res.json({ riders: store.riders.map(sanitizeRider) });
  });

  app.post('/api/riders', requireAuth, (req: AuthedRequest, res) => {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Only Admin can register riders.' });
      return;
    }
    const { name, phone, password, vehicleType, active } = req.body as {
      name?: string;
      phone?: string;
      password?: string;
      vehicleType?: VehicleType;
      active?: boolean;
    };

    const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim().slice(0, 30) : '';
    const phoneNormalized = normalizePhone(cleanPhone);
    const cleanPass = typeof password === 'string' ? password : '';
    const cleanVehicle: VehicleType = vehicleType === 'rickshaw' ? 'rickshaw' : 'motorcycle';

    if (cleanName.length < 2 || phoneNormalized.length < 7 || cleanPass.length < 4) {
      res.status(400).json({ error: 'Name, phone number, and password (min 4 chars) required.' });
      return;
    }

    if (
      store.riders.some((r) => r.phoneNormalized === phoneNormalized) ||
      store.users.some((u) => u.phoneNormalized === phoneNormalized)
    ) {
      res.status(409).json({ error: 'An account with this phone number already exists.' });
      return;
    }

    const now = Date.now();
    const rider: StoredRider = {
      id: `rider_${crypto.randomUUID().slice(0, 10)}`,
      name: cleanName,
      phone: cleanPhone,
      phoneNormalized,
      passwordHash: hashPassword(cleanPass),
      vehicleType: cleanVehicle,
      active: active !== false,
      lat: SERAI_NAURANG_CENTER.lat + (Math.random() - 0.5) * 0.008,
      lng: SERAI_NAURANG_CENTER.lng + (Math.random() - 0.5) * 0.008,
      locationUpdatedAt: now,
      createdAt: now,
      updatedAt: now,
    };
    store.riders.push(rider);
    saveStore();

    const safe = sanitizeRider(rider);
    broadcastEvent('riders:updated', { riders: store.riders.map(sanitizeRider) }, (u) => u.role === 'admin' || u.role === 'rider');
    res.status(201).json({ rider: safe });
  });

  app.put('/api/riders/:id', requireAuth, (req: AuthedRequest, res) => {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Only Admin can edit riders.' });
      return;
    }
    const rider = store.riders.find((r) => r.id === req.params.id);
    if (!rider) {
      res.status(404).json({ error: 'Rider not found.' });
      return;
    }
    const { name, phone, password, vehicleType, active } = req.body as {
      name?: string;
      phone?: string;
      password?: string;
      vehicleType?: VehicleType;
      active?: boolean;
    };

    if (typeof phone === 'string' && normalizePhone(phone).length >= 7) {
      const nextPhoneNorm = normalizePhone(phone);
      const conflictRider = store.riders.some((r) => r.id !== rider.id && r.phoneNormalized === nextPhoneNorm);
      const conflictUser = store.users.some((u) => u.phoneNormalized === nextPhoneNorm);
      if (conflictRider || conflictUser) {
        res.status(409).json({ error: 'This phone number is already in use by another account.' });
        return;
      }
      rider.phone = phone.trim().slice(0, 30);
      rider.phoneNormalized = nextPhoneNorm;
    }

    if (typeof name === 'string' && name.trim().length >= 2) rider.name = name.trim().slice(0, 80);
    if (typeof password === 'string' && password.trim().length >= 4) {
      rider.passwordHash = hashPassword(password.trim());
    }
    if (vehicleType === 'motorcycle' || vehicleType === 'rickshaw') {
      rider.vehicleType = vehicleType;
    }
    if (typeof active === 'boolean') rider.active = active;
    rider.updatedAt = Date.now();
    saveStore();

    const list = store.riders.map(sanitizeRider);
    broadcastEvent('riders:updated', { riders: list }, (u) => u.role === 'admin' || u.role === 'rider');
    res.json({ rider: sanitizeRider(rider) });
  });

  app.delete('/api/riders/:id', requireAuth, (req: AuthedRequest, res) => {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Only Admin can delete riders.' });
      return;
    }
    const idx = store.riders.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Rider not found.' });
      return;
    }
    const [removed] = store.riders.splice(idx, 1);
    saveStore();
    disconnectUserSockets(removed.id);
    const list = store.riders.map(sanitizeRider);
    broadcastEvent('riders:updated', { riders: list }, (u) => u.role === 'admin' || u.role === 'rider');
    res.json({ ok: true });
  });

  app.post('/api/riders/seed-default', requireAuth, (req: AuthedRequest, res) => {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Only Admin can seed riders.' });
      return;
    }
    if (store.riders.length > 0) {
      res.json({ riders: store.riders.map(sanitizeRider) });
      return;
    }
    const { initialPassword } = req.body as { initialPassword?: string };
    const cleanPass = typeof initialPassword === 'string' ? initialPassword.trim() : '';
    if (cleanPass.length < 4) {
      res.status(400).json({ error: 'Please provide an initial rider password (min 4 characters).' });
      return;
    }

    const defaults: Array<{ name: string; phone: string; vehicleType: VehicleType }> = [
      { name: 'Munawar Khan', phone: '0341 4453604', vehicleType: 'motorcycle' },
      { name: 'Zohaib Khan', phone: '0332 8083697', vehicleType: 'motorcycle' },
      { name: 'Wasif Khan', phone: '03700541072', vehicleType: 'rickshaw' },
      { name: 'Ashir Zaman', phone: '03295687392', vehicleType: 'motorcycle' },
    ];
    const now = Date.now();
    defaults.forEach((d, idx) => {
      store.riders.push({
        id: `seed_rider_${idx + 1}`,
        name: d.name,
        phone: d.phone,
        phoneNormalized: normalizePhone(d.phone),
        passwordHash: hashPassword(cleanPass),
        vehicleType: d.vehicleType,
        active: true,
        lat: SERAI_NAURANG_CENTER.lat + (idx - 1.5) * 0.004,
        lng: SERAI_NAURANG_CENTER.lng + (idx - 1.5) * 0.004,
        locationUpdatedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    });
    saveStore();
    const list = store.riders.map(sanitizeRider);
    broadcastEvent('riders:updated', { riders: list }, (u) => u.role === 'admin' || u.role === 'rider');
    res.json({ riders: list });
  });

  app.post('/api/riders/location', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    if (u.role !== 'rider') {
      res.status(403).json({ error: 'Only riders can broadcast rider GPS.' });
      return;
    }
    const { lat, lng } = req.body as { lat?: number; lng?: number };
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'Invalid GPS coordinates.' });
      return;
    }

    const rider = store.riders.find((r) => r.id === u.id);
    if (!rider) {
      res.status(404).json({ error: 'Rider not found.' });
      return;
    }

    const now = Date.now();
    rider.lat = lat;
    rider.lng = lng;
    rider.locationUpdatedAt = now;
    rider.updatedAt = now;

    const affectedCustomerIds = new Set<string>();
    for (const order of store.orders) {
      if (
        order.assignedRiderId === rider.id &&
        order.status !== 'completed' &&
        order.status !== 'cancelled'
      ) {
        order.riderLat = lat;
        order.riderLng = lng;
        order.riderLocationUpdatedAt = now;
        order.updatedAt = now;
        affectedCustomerIds.add(order.customerId);
        broadcastEvent('order:updated', { order }, (target) =>
          target.role === 'admin' || target.id === rider.id || target.id === order.customerId
        );
      }
    }
    saveStore();

    broadcastEvent(
      'riders:updated',
      { riders: store.riders.map(sanitizeRider) },
      (target) => target.role === 'admin' || target.role === 'rider'
    );
    res.json({ ok: true, rider: sanitizeRider(rider) });
  });

  // --- Orders Endpoints ---
  app.get('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    if (u.role === 'admin') {
      res.json({ orders: [...store.orders].sort((a, b) => b.createdAt - a.createdAt) });
      return;
    }
    if (u.role === 'rider') {
      res.json({
        orders: store.orders
          .filter((o) => o.assignedRiderId === u.id)
          .sort((a, b) => b.createdAt - a.createdAt),
      });
      return;
    }
    res.json({
      orders: store.orders
        .filter((o) => o.customerId === u.id)
        .sort((a, b) => b.createdAt - a.createdAt),
    });
  });

  app.post('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    const {
      category,
      items,
      vehicleType,
      deliveryAddress,
      deliveryLat,
      deliveryLng,
      routeDistanceKm,
      notes,
    } = req.body as {
      category?: string;
      items?: string[];
      vehicleType?: VehicleType;
      deliveryAddress?: string;
      deliveryLat?: number;
      deliveryLng?: number;
      routeDistanceKm?: number;
      notes?: string;
    };

    const cleanItems = Array.isArray(items)
      ? items.filter((i): i is string => typeof i === 'string' && i.trim().length > 0).slice(0, 30)
      : [];
    if (cleanItems.length === 0) {
      res.status(400).json({ error: 'Please select at least one item.' });
      return;
    }
    if (
      typeof deliveryLat !== 'number' ||
      typeof deliveryLng !== 'number' ||
      !Number.isFinite(deliveryLat) ||
      !Number.isFinite(deliveryLng) ||
      deliveryLat < -90 ||
      deliveryLat > 90 ||
      deliveryLng < -180 ||
      deliveryLng > 180
    ) {
      res.status(400).json({ error: 'Valid delivery location coordinates are required.' });
      return;
    }

    const straightKm = calculateDistanceKm(
      SERAI_NAURANG_CENTER.lat,
      SERAI_NAURANG_CENTER.lng,
      deliveryLat,
      deliveryLng
    );
    if (!Number.isFinite(straightKm) || straightKm > SERVICE_RADIUS_KM) {
      res.status(400).json({
        error: `Delivery is only available within ${SERVICE_RADIUS_KM} km of Serai Naurang.`,
      });
      return;
    }

    const sanitizedRouteKm =
      typeof routeDistanceKm === 'number' &&
      Number.isFinite(routeDistanceKm) &&
      routeDistanceKm >= straightKm &&
      routeDistanceKm <= 40
        ? Math.round(routeDistanceKm * 10) / 10
        : straightKm;
    const effectiveKm = Math.max(1, straightKm, sanitizedRouteKm);
    const deliveryFeePkr = Math.round(effectiveKm * PRICE_PER_KM_PKR);
    const isNight = !isDaytimeDeliveryOpen();
    const now = Date.now();

    const order: StoredOrder = {
      id: `ord_${crypto.randomUUID().slice(0, 10)}`,
      customerId: u.id,
      customerName: u.name,
      customerPhone: u.phone,
      category: typeof category === 'string' && category.trim() ? category.trim().slice(0, 80) : 'General Delivery',
      itemsText: cleanItems.join(', ').slice(0, 1000),
      items: cleanItems,
      vehicleType: vehicleType === 'rickshaw' ? 'rickshaw' : 'motorcycle',
      deliveryAddress:
        typeof deliveryAddress === 'string' && deliveryAddress.trim().length >= 2
          ? deliveryAddress.trim().slice(0, 300)
          : 'Serai Naurang',
      deliveryLat,
      deliveryLng,
      distanceKm: effectiveKm,
      deliveryFeePkr,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 500) : '',
      scheduledForDaytime: isNight,
      status: isNight ? 'scheduled_daytime' : 'pending',
      assignedRiderId: null,
      assignedRiderName: null,
      assignedRiderPhone: null,
      assignedRiderVehicle: null,
      riderLat: null,
      riderLng: null,
      riderLocationUpdatedAt: null,
      completedByRiderId: null,
      completedByRiderName: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    store.orders.unshift(order);
    saveStore();
    broadcastEvent('order:updated', { order }, (target) => target.role === 'admin' || target.id === u.id);
    res.status(201).json({ order });
  });

  app.post('/api/orders/:id/assign', requireAuth, (req: AuthedRequest, res) => {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Only Admin can assign orders to riders.' });
      return;
    }
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const { riderId, autoAssign } = req.body as { riderId?: string; autoAssign?: boolean };

    let chosenRider: StoredRider | undefined;
    if (autoAssign) {
      const active = store.riders.filter((r) => r.active);
      const preferred = active.filter((r) => r.vehicleType === order.vehicleType);
      const pool = preferred.length > 0 ? preferred : active;
      let minDist = Infinity;
      for (const r of pool) {
        const d = calculateDistanceKm(r.lat, r.lng, order.deliveryLat, order.deliveryLng);
        if (d < minDist) {
          minDist = d;
          chosenRider = r;
        }
      }
    } else if (riderId) {
      chosenRider = store.riders.find((r) => r.id === riderId);
    }

    if (!chosenRider) {
      res.status(400).json({ error: 'No available rider selected.' });
      return;
    }

    const now = Date.now();
    order.status = 'assigned';
    order.assignedRiderId = chosenRider.id;
    order.assignedRiderName = chosenRider.name;
    order.assignedRiderPhone = chosenRider.phone;
    order.assignedRiderVehicle = chosenRider.vehicleType;
    order.riderLat = chosenRider.lat;
    order.riderLng = chosenRider.lng;
    order.riderLocationUpdatedAt = now;
    order.updatedAt = now;
    saveStore();

    broadcastEvent(
      'order:updated',
      { order },
      (target) =>
        target.role === 'admin' || target.id === chosenRider!.id || target.id === order.customerId
    );
    res.json({ order });
  });

  app.post('/api/orders/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const isAssignedRider = u.role === 'rider' && order.assignedRiderId === u.id;
    if (u.role !== 'admin' && !isAssignedRider) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (order.status === 'completed' || order.status === 'cancelled') {
      res.status(400).json({ error: 'Order is already finalized.' });
      return;
    }

    const { status } = req.body as { status?: OrderStatus };
    if (status !== 'picked_up' && status !== 'on_the_way' && status !== 'completed') {
      res.status(400).json({ error: 'Invalid status transition.' });
      return;
    }

    const now = Date.now();
    order.status = status;
    order.updatedAt = now;
    if (status === 'completed') {
      order.completedByRiderId = order.assignedRiderId || u.id;
      order.completedByRiderName = order.assignedRiderName || u.name;
      order.completedAt = now;
    }
    saveStore();

    broadcastEvent(
      'order:updated',
      { order },
      (target) =>
        target.role === 'admin' ||
        (order.assignedRiderId !== null && target.id === order.assignedRiderId) ||
        target.id === order.customerId
    );
    res.json({ order });
  });

  app.post('/api/orders/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (u.role !== 'admin' && (order.customerId !== u.id || !['pending', 'scheduled_daytime'].includes(order.status))) {
      res.status(403).json({ error: 'Cannot cancel this order.' });
      return;
    }
    order.status = 'cancelled';
    order.updatedAt = Date.now();
    saveStore();

    broadcastEvent(
      'order:updated',
      { order },
      (target) => target.role === 'admin' || target.id === order.customerId
    );
    res.json({ order });
  });

  // --- Real-Time Chat & Voice Messages Endpoints ---
  app.get('/api/chat', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    const channelType = req.query.channelType === 'rider_fleet' ? 'rider_fleet' : 'direct_support';
    const participantId = typeof req.query.participantId === 'string' ? req.query.participantId : u.id;

    if (channelType === 'rider_fleet') {
      if (u.role !== 'admin' && u.role !== 'rider') {
        res.status(403).json({ error: 'Fleet chat is restricted to Riders and Admin.' });
        return;
      }
      const list = store.chatMessages
        .filter((m) => m.channelType === 'rider_fleet')
        .slice(-80);
      res.json({ messages: list });
      return;
    }

    if (u.role === 'customer' && participantId !== u.id) {
      res.status(403).json({ error: 'Customers can only view their own support chat.' });
      return;
    }

    const list = store.chatMessages
      .filter((m) => m.channelType === 'direct_support' && m.participantId === participantId)
      .slice(-80);
    res.json({ messages: list });
  });

  app.get('/api/chat/threads', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    if (u.role !== 'admin' && u.role !== 'rider') {
      res.json({ threads: [{ id: u.id, name: u.name }] });
      return;
    }
    const map: Record<string, string> = {};
    for (const o of store.orders) {
      map[o.customerId] = o.customerName;
    }
    for (const c of store.users) {
      map[c.id] = c.name;
    }
    for (const m of store.chatMessages) {
      if (m.channelType === 'direct_support') {
        map[m.participantId] = m.participantName;
      }
    }
    const threads = Object.entries(map).map(([id, name]) => ({ id, name }));
    res.json({ threads });
  });

  app.post('/api/chat', requireAuth, (req: AuthedRequest, res) => {
    const u = req.user!;
    const { channelType, participantId, participantName, messageType, text, audioDataUrl, audioDurationSec } =
      req.body as {
        channelType?: 'rider_fleet' | 'direct_support';
        participantId?: string;
        participantName?: string;
        messageType?: 'text' | 'voice';
        text?: string;
        audioDataUrl?: string | null;
        audioDurationSec?: number | null;
      };

    const cleanChannel = channelType === 'rider_fleet' ? 'rider_fleet' : 'direct_support';
    if (cleanChannel === 'rider_fleet' && u.role !== 'admin' && u.role !== 'rider') {
      res.status(403).json({ error: 'Customers cannot post in Rider Fleet chat.' });
      return;
    }

    const targetParticipantId =
      cleanChannel === 'rider_fleet'
        ? 'fleet'
        : u.role === 'customer'
        ? u.id
        : typeof participantId === 'string' && participantId
        ? participantId
        : u.id;

    const VOICE_DATA_URL_RE =
      /^data:audio\/(?:webm|mp4|ogg|mpeg|wav|aac|x-m4a)(?:;\s*codecs=[a-zA-Z0-9.,_-]+)?;base64,[A-Za-z0-9+/=]+$/i;
    const isVoice =
      messageType === 'voice' &&
      typeof audioDataUrl === 'string' &&
      VOICE_DATA_URL_RE.test(audioDataUrl);
    if (messageType === 'voice' && !isVoice) {
      res.status(400).json({ error: 'Invalid voice note format.' });
      return;
    }
    if (isVoice && audioDataUrl!.length > 260000) {
      res.status(400).json({ error: 'Voice note too large (max ~20 seconds).' });
      return;
    }

    const cleanText = typeof text === 'string' ? text.trim().slice(0, 1000) : '';
    if (!isVoice && !cleanText) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const resolvedParticipantName =
      u.role === 'customer'
        ? u.name
        : typeof participantName === 'string' && participantName.trim()
        ? participantName.trim().slice(0, 80)
        : u.name;

    const msg: StoredChatMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 10)}`,
      channelType: cleanChannel,
      participantId: targetParticipantId,
      participantName: resolvedParticipantName,
      senderId: u.id,
      senderName: u.name,
      senderRole: u.role,
      messageType: isVoice ? 'voice' : 'text',
      text: isVoice ? cleanText || 'Voice note' : cleanText,
      audioDataUrl: isVoice ? audioDataUrl! : null,
      audioDurationSec: isVoice && typeof audioDurationSec === 'number' ? audioDurationSec : null,
      createdAt: Date.now(),
    };

    store.chatMessages.push(msg);
    if (store.chatMessages.length > 500) {
      store.chatMessages = store.chatMessages.slice(-500);
    }
    saveStore();

    broadcastEvent('chat:message', { message: msg }, (target) => {
      if (cleanChannel === 'rider_fleet') {
        return target.role === 'admin' || target.role === 'rider';
      }
      return target.role === 'admin' || target.role === 'rider' || target.id === targetParticipantId;
    });

    res.status(201).json({ message: msg });
  });

  app.get(['/api/health', '/healthz'], (_req, res) => {
    res.status(200).json({ ok: true });
  });

  // --- Vite / Static Frontend Mounting ---
  if (!IS_PROD) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server,
          path: '/__vite_ws',
        },
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SERAI NAURANG DELIVERY server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    for (const c of wsClients) {
      try {
        c.ws.close(1001, 'Server shutting down');
      } catch {
        // ignore
      }
    }
    wss.close(() => {
      server.close(() => {
        process.exit(0);
      });
    });
    setTimeout(() => process.exit(0), 3000).unref();
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

void startServer();
