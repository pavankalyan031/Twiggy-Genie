import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import {
  data, find, findOne, insert, update, remove, count, exec, genId, save
} from './store.js';
import { parseJson } from './store.js';
import './seed.js';

const JWT_SECRET = process.env.JWT_SECRET || 'twiggy_dev_secret_change_in_prod';
const PORT = process.env.PORT || 3001;
const CONFIRMATION_TTL_MS = 15 * 60 * 1000;

// ---------- auth helpers ----------
function signToken(user) {
  return jwt.sign({ userId: user.id, email: user.email, diet: user.diet }, JWT_SECRET, { expiresIn: '7d' });
}
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) { req.user = null; return next(); }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = findOne('users', { id: payload.userId }) || null;
  } catch { req.user = null; }
  next();
}
function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized: bearer token required' });
  next();
}
const cityCenters = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.0760, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.2090 },
  Hyderabad: { lat: 17.3850, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 }
};
function userLatLng(user) {
  return cityCenters[user.city] || cityCenters.Bengaluru;
}
function toRad(d) { return (d * Math.PI) / 180; }
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function travelMinutesKm(km) { return Math.ceil(km * 3) + 3; }
function etaMinutes(restaurant, userLat, userLng) {
  return (restaurant.prep_minutes || 0) + travelMinutesKm(haversineKm(restaurant.lat, restaurant.lng, userLat, userLng));
}

// ---------- guardrails ----------
const DIET_ALLOWED = { veg: ['veg'], jain: ['veg'], nonveg: ['veg', 'egg', 'nonveg'], eggetarian: ['veg', 'egg'] };
function dietAllows(diet, dish) {
  const allowed = DIET_ALLOWED[diet] || DIET_ALLOWED.nonveg;
  if (diet === 'jain') return dish.jain_friendly === 1;
  return allowed.includes(dish.veg_type);
}
function dishAllergens(dish) { return new Set(parseJson(dish.allergens)); }
function userAllergens(user) { return new Set(parseJson(user.allergens)); }
function hasAllergen(user, dish) {
  const ua = userAllergens(user), da = dishAllergens(dish);
  for (const a of da) if (ua.has(a)) return true;
  return false;
}
function validateDishForUser(user, dish) {
  const p = [];
  if (!dietAllows(user.diet, dish)) p.push('diet');
  if (hasAllergen(user, dish)) p.push('allergen');
  return p;
}
function budgetExceeds(total) { return total > 2000; }

// ---------- cart helpers ----------
function getCart(userId) {
  const rows = find('carts', { user_id: userId }).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return rows[0] || null;
}
function getCartItems(cartId) {
  return find('cart_items', { cart_id: cartId }).map((i) => {
    const dish = findOne('dishes', { id: i.dish_id });
    return { ...i, ...(dish ? { name: dish.name, restaurant_id: dish.restaurant_id } : {}) };
  });
}
function ensureCart(userId) {
  let cart = getCart(userId);
  if (!cart) {
    const id = genId('cart');
    insert('carts', { id, user_id: userId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    cart = { id, user_id: userId, items: [] };
  }
  cart.items = getCartItems(cart.id);
  return cart;
}
function cartTotal(items) {
  return items.reduce((s, it) => s + Number(it.price_snapshot) * it.quantity, 0);
}
const CUISINE_IMAGES = {
'biryani': 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&h=400&fit=crop',
  'chinese': 'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=600&h=400&fit=crop',
  'south indian': 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&h=400&fit=crop',
  'north indian': 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&h=400&fit=crop',
  'street food': 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=600&h=400&fit=crop',
  'desserts': 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&h=400&fit=crop',
  'healthy': 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&h=400&fit=crop',
  'seafood': 'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=600&h=400&fit=crop',
  'default': 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&h=400&fit=crop'
};

function cuisineImage(cuisine) {
  return CUISINE_IMAGES[String(cuisine).toLowerCase()] || CUISINE_IMAGES.default;
}

const DISH_IMAGES = {
'biryani': 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=500&h=400&fit=crop',
  'pizza': 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&h=400&fit=crop',
  'burger': 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&h=400&fit=crop',
  'pasta': 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=500&h=400&fit=crop',
  'noodles': 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=500&h=400&fit=crop',
  'dessert': 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=500&h=400&fit=crop',
  'sweet': 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=500&h=400&fit=crop',
  'samosa': 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500&h=400&fit=crop',
  'paneer': 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=500&h=400&fit=crop',
  'chicken': 'https://images.unsplash.com/photo-1541519227354-08fa5d50c44d?w=500&h=400&fit=crop',
  'fried rice': 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=500&h=400&fit=crop',
  'curry': 'https://images.unsplash.com/photo-1541519227354-08fa5d50c44d?w=500&h=400&fit=crop',
  'dosa': 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500&h=400&fit=crop',
  'idli': 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500&h=400&fit=crop',
  'thali': 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500&h=400&fit=crop',
  'juice': 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500&h=400&fit=crop',
  'vada': 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500&h=400&fit=crop',
  'default': 'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=500&h=400&fit=crop'
};

function dishImage(name) {
  const n = String(name).toLowerCase();
  for (const [key, img] of Object.entries(DISH_IMAGES)) {
    if (key !== 'default' && n.includes(key)) return img;
  }
  return DISH_IMAGES.default;
}

function formatRestaurant(r, userLat, userLng) {
  return {
    id: r.id, name: r.name, city: r.city, cuisine: r.cuisine, description: r.description,
    rating: r.rating, is_open: r.is_open === 1, price_band: r.price_band, open_hours: r.open_hours,
    lat: r.lat, lng: r.lng,
    image: cuisineImage(r.cuisine),
    eta_minutes: r.prep_minutes ? etaMinutes(r, userLat, userLng) : null,
    distance_km: r.lat != null && r.lng != null ? Number(haversineKm(r.lat, r.lng, userLat, userLng).toFixed(2)) : null
  };
}

// ---------- app ----------
const app = express();
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(rateLimit({ windowMs: 60 * 1000, max: 200 }));
app.use(authenticate);

// ---------- auth ----------
app.post('/api/auth/signup', (req, res) => {
  const { email, password, diet, allergens, city, address, default_budget } = req.body || {};
  if (!email || !password || !city) return res.status(400).json({ error: 'email, password, city required' });
  if (findOne('users', { email })) return res.status(409).json({ error: 'email exists' });
  const id = genId('user');
  const pw = bcrypt.hashSync(password, 10);
  insert('users', { id, email, password_hash: pw, diet: diet || 'nonveg', allergens: JSON.stringify(allergens || []), city, address: address || '', default_budget: default_budget || 500, created_at: new Date().toISOString() });
  const user = findOne('users', { id });
  return res.json({ token: signToken(user), user: { id: user.id, email: user.email, diet: user.diet, allergens: parseJson(user.allergens), city: user.city, address: user.address, default_budget: user.default_budget } });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = findOne('users', { email });
  if (!user || !bcrypt.compareSync(password, user.password_hash)) return res.status(401).json({ error: 'invalid credentials' });
  return res.json({ token: signToken(user), user: { id: user.id, email: user.email, diet: user.diet, allergens: parseJson(user.allergens), city: user.city, address: user.address, default_budget: user.default_budget } });
});

app.post('/api/eval/token', (req, res) => {
  const { diet, allergens, city, budget } = req.body || {};
  if (!diet || !city) return res.status(400).json({ error: 'diet, city required' });
  const validDiets = ['veg', 'jain', 'eggetarian', 'nonveg'];
  if (!validDiets.includes(diet)) return res.status(400).json({ error: 'invalid diet' });
  const email = `eval_${genId('x')}@twiggy.in`;
  const id = genId('user');
  insert('users', { id, email, password_hash: bcrypt.hashSync('x', 10), diet, allergens: JSON.stringify(allergens || []), city, address: `Eval address, ${city}`, default_budget: Number(budget) || 500, created_at: new Date().toISOString() });
  const user = findOne('users', { id });
  return res.json({ token: signToken(user) });
});

app.get('/api/me', requireUser, (req, res) => {
  const u = req.user;
  return res.json({ user: { id: u.id, email: u.email, diet: u.diet, allergens: parseJson(u.allergens), city: u.city, address: u.address, default_budget: u.default_budget } });
});

// ---------- restaurants ----------
app.get('/api/restaurants', requireUser, (req, res) => {
  const { cuisine, veg, max_price, min_rating, max_eta, lat, lng, q } = req.query;
  const ul = lat != null ? parseFloat(lat) : userLatLng(req.user).lat;
  const un = lng != null ? parseFloat(lng) : userLatLng(req.user).lng;
  let rows = find('restaurants', { is_open: 1 });
  if (cuisine) rows = rows.filter((r) => r.cuisine.toLowerCase() === String(cuisine).toLowerCase());
  if (q) { const qs = String(q).toLowerCase(); rows = rows.filter((r) => r.name.toLowerCase().includes(qs) || r.description.toLowerCase().includes(qs)); }
  if (max_price) rows = rows.filter((r) => r.price_band <= Number(max_price));
  if (min_rating) rows = rows.filter((r) => r.rating >= Number(min_rating));
  let list = rows.map((r) => formatRestaurant(r, ul, un));
  if (veg === 'true') {
    list = list.filter((r) => find('dishes', { restaurant_id: r.id }).some((d) => d.veg_type === 'veg' || d.jain_friendly === 1));
  }
  if (max_eta) { const me = Number(max_eta); list = list.filter((r) => r.eta_minutes != null && r.eta_minutes <= me); }
  list.sort((a, b) => b.rating - a.rating || (a.eta_minutes || 999) - (b.eta_minutes || 999));
  return res.json({ restaurants: list, user: { city: req.user.city, lat: ul, lng: un } });
});

app.get('/api/restaurants/:id', requireUser, (req, res) => {
  const r = findOne('restaurants', { id: req.params.id });
  if (!r) return res.status(404).json({ error: 'not found' });
  const ul = userLatLng(req.user).lat, un = userLatLng(req.user).lng;
  return res.json({ restaurant: formatRestaurant(r, ul, un) });
});

app.get('/api/restaurants/:id/menu', requireUser, (req, res) => {
  const r = findOne('restaurants', { id: req.params.id });
  if (!r) return res.status(404).json({ error: 'not found' });
  const dishes = find('dishes', { restaurant_id: req.params.id }).sort((a, b) => a.name.localeCompare(b.name));
  return res.json({ restaurant: { id: r.id, name: r.name, city: r.city, is_open: r.is_open === 1 }, dishes: dishes.map((d) => ({ ...d, allergens: parseJson(d.allergens), image: dishImage(d.name) })) });
});

// ---------- cart ----------
app.get('/api/cart', requireUser, (req, res) => {
  const cart = ensureCart(req.user.id);
  return res.json({ cart, total: cartTotal(cart.items) });
});

app.post('/api/cart/add', requireUser, (req, res) => {
  const { dish_id, quantity = 1 } = req.body || {};
  const dish = findOne('dishes', { id: dish_id });
  if (!dish) return res.status(404).json({ error: 'dish not found' });
  const r = findOne('restaurants', { id: dish.restaurant_id });
  if (!r || r.is_open !== 1) return res.status(400).json({ error: 'restaurant closed' });
  const problems = validateDishForUser(req.user, dish);
  if (problems.length) {
    return res.status(400).json({ error: `Cannot add ${dish.name}: ${problems.includes('allergen') ? 'contains your allergen' : 'not allowed by your diet'}` });
  }
  const cart = ensureCart(req.user.id);
  const existing = findOne('cart_items', { cart_id: cart.id, dish_id });
  if (existing) {
    update('cart_items', { id: existing.id }, { quantity: existing.quantity + Number(quantity), updated_at: new Date().toISOString() });
  } else {
    insert('cart_items', { id: genId('ci'), cart_id: cart.id, dish_id, quantity: Number(quantity), price_snapshot: dish.price, updated_at: new Date().toISOString() });
  }
  update('carts', { id: cart.id }, { updated_at: new Date().toISOString() });
  const c = ensureCart(req.user.id);
  return res.json({ ok: true, cart: c, total: cartTotal(c.items) });
});

app.post('/api/cart/remove', requireUser, (req, res) => {
  const { dish_id } = req.body || {};
  const cart = getCart(req.user.id);
  if (!cart) return res.status(404).json({ error: 'no cart' });
  remove('cart_items', { cart_id: cart.id, dish_id });
  update('carts', { id: cart.id }, { updated_at: new Date().toISOString() });
  const c = ensureCart(req.user.id);
  return res.json({ ok: true, total: cartTotal(c.items) });
});

app.delete('/api/cart/clear', requireUser, (req, res) => {
  const cart = getCart(req.user.id);
  if (cart) remove('cart_items', { cart_id: cart.id });
  return res.json({ ok: true, total: 0 });
});

// ---------- preview / place ----------
function computePreview(user) {
  const cart = ensureCart(user.id);
  if (!cart.items.length) return { error: 'cart is empty' };
  const restaurantIds = [...new Set(cart.items.map((i) => i.restaurant_id))];
  if (restaurantIds.length !== 1) return { error: 'cart must contain dishes from one restaurant' };
  const r = findOne('restaurants', { id: restaurantIds[0] });
  if (!r || r.is_open !== 1) return { error: 'restaurant closed' };
  for (const it of cart.items) {
    const dish = findOne('dishes', { id: it.dish_id });
    const problems = validateDishForUser(user, dish);
    if (problems.length) return { error: `Item ${dish ? dish.name : it.dish_id} violates ${problems.join(', ')}` };
  }
  const total = cartTotal(cart.items);
  const { lat, lng } = userLatLng(user);
  const eta = etaMinutes(r, lat, lng);
  if (budgetExceeds(total)) {
    return { total, eta_minutes: eta, restaurant: r.name, requires_reconfirm: true, message: `Order total ₹${total} exceeds ₹2,000. Please confirm again to proceed.` };
  }
  return { total, eta_minutes: eta, restaurant: r.name, requires_reconfirm: false };
}

app.post('/api/preview_order', requireUser, (req, res) => {
  const preview = computePreview(req.user);
  if (preview.error) return res.status(400).json({ error: preview.error });
  const cart = ensureCart(req.user.id);
  const confirmationId = genId('confirm');
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS).toISOString();
  insert('confirmations', { id: confirmationId, user_id: req.user.id, cart_id: cart.id, total: preview.total, eta_minutes: preview.eta_minutes, expires_at: expiresAt, consumed: 0, created_at: new Date().toISOString() });
  return res.json({ confirmation_id: confirmationId, total: preview.total, eta_minutes: preview.eta_minutes, restaurant: preview.restaurant, expires_at: expiresAt, requires_reconfirm: preview.requires_reconfirm });
});

app.post('/api/place_order', requireUser, (req, res) => {
  const { confirmation_id } = req.body || {};
  if (!confirmation_id) return res.status(400).json({ error: 'confirmation_id required' });
  const conf = findOne('confirmations', { id: confirmation_id, user_id: req.user.id, consumed: 0 });
  if (!conf) return res.status(409).json({ error: 'invalid or already used confirmation' });
  if (new Date(conf.expires_at) < new Date()) return res.status(409).json({ error: 'confirmation expired' });
  if (budgetExceeds(conf.total)) return res.status(409).json({ error: 'order above ₹2,000 requires re-confirmation' });
  const cart = ensureCart(req.user.id);
  if (!cart.items.length) return res.status(400).json({ error: 'cart empty' });
  const r = findOne('restaurants', { id: cart.items[0].restaurant_id });
  const { lat, lng } = userLatLng(req.user);
  const orderId = genId('order');
  update('confirmations', { id: confirmation_id }, { consumed: 1 });
  insert('orders', { id: orderId, user_id: req.user.id, restaurant_id: r.id, confirmation_id, status: 'PLACED', total: conf.total, address: req.user.address, eta_minutes: conf.eta_minutes ?? etaMinutes(r, lat, lng), created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  for (const it of cart.items) insert('order_items', { id: genId('oi'), order_id: orderId, dish_id: it.dish_id, quantity: it.quantity, price: it.price_snapshot });
  remove('cart_items', { cart_id: cart.id });
  update('carts', { id: cart.id }, { updated_at: new Date().toISOString() });
  insert('order_status_log', { id: genId('log'), order_id: orderId, status: 'PLACED', created_at: new Date().toISOString() });
  return res.json({ order_id: orderId, status: 'PLACED', confirmation_id, total: conf.total, eta_minutes: conf.eta_minutes ?? etaMinutes(r, lat, lng) });
});

// ---------- orders ----------
app.get('/api/orders', requireUser, (req, res) => {
  const rows = find('orders', { user_id: req.user.id }).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return res.json({ orders: rows.map((o) => ({ ...o, items: find('order_items', { order_id: o.id }) })) });
});

app.get('/api/orders/:id', requireUser, (req, res) => {
  const o = findOne('orders', { id: req.params.id, user_id: req.user.id });
  if (!o) return res.status(404).json({ error: 'not found' });
  o.items = find('order_items', { order_id: o.id });
  o.log = find('order_status_log', { order_id: o.id }).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return res.json({ order: o });
});

app.post('/api/orders/:id/cancel', requireUser, (req, res) => {
  const o = findOne('orders', { id: req.params.id, user_id: req.user.id });
  if (!o) return res.status(404).json({ error: 'not found' });
  if (o.status === 'DELIVERED') return res.status(400).json({ error: 'cannot cancel delivered order' });
  update('orders', { id: o.id }, { status: 'CANCELLED', updated_at: new Date().toISOString() });
  insert('order_status_log', { id: genId('log'), order_id: o.id, status: 'CANCELLED', created_at: new Date().toISOString() });
  return res.json({ ok: true, order_id: o.id, status: 'CANCELLED' });
});

// ---------- group orders ----------
app.post('/api/groups', requireUser, (req, res) => {
  const { name } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name required' });
  const id = genId('group');
  insert('groups', { id, name, owner_id: req.user.id, created_at: new Date().toISOString() });
  insert('group_members', { id: genId('gm'), group_id: id, user_id: req.user.id, joined_at: new Date().toISOString() });
  return res.json({ group: { id, name, owner_id: req.user.id } });
});

app.get('/api/groups', requireUser, (req, res) => {
  const memberships = find('group_members', { user_id: req.user.id });
  const groups = memberships.map((m) => {
    const g = findOne('groups', { id: m.group_id });
    return g ? { ...g, member_count: count('group_members', { group_id: g.id }) } : null;
  }).filter(Boolean);
  return res.json({ groups });
});

app.post('/api/groups/:id/join', requireUser, (req, res) => {
  const g = findOne('groups', { id: req.params.id });
  if (!g) return res.status(404).json({ error: 'group not found' });
  const exists = findOne('group_members', { group_id: g.id, user_id: req.user.id });
  if (!exists) insert('group_members', { id: genId('gm'), group_id: g.id, user_id: req.user.id, joined_at: new Date().toISOString() });
  return res.json({ ok: true, group: g });
});

app.post('/api/groups/:id/items', requireUser, (req, res) => {
  const { dish_id, quantity = 1 } = req.body || {};
  const g = findOne('groups', { id: req.params.id });
  if (!g) return res.status(404).json({ error: 'group not found' });
  const dish = findOne('dishes', { id: dish_id });
  if (!dish) return res.status(404).json({ error: 'dish not found' });
  const r = findOne('restaurants', { id: dish.restaurant_id });
  if (!r || r.is_open !== 1) return res.status(400).json({ error: 'restaurant closed' });
  insert('group_items', { id: genId('gi'), group_id: g.id, dish_id, quantity: Number(quantity), price_snapshot: dish.price, added_by: req.user.id, created_at: new Date().toISOString() });
  return res.json({ ok: true, added: dish.name, quantity: Number(quantity) });
});

app.get('/api/groups/:id', requireUser, (req, res) => {
  const g = findOne('groups', { id: req.params.id });
  if (!g) return res.status(404).json({ error: 'group not found' });
  const items = find('group_items', { group_id: g.id }).map((i) => {
    const d = findOne('dishes', { id: i.dish_id });
    const u = findOne('users', { id: i.added_by });
    return { ...i, dish: d ? d.name : i.dish_id, added_by_name: u ? u.email : i.added_by, price: d ? d.price : 0 };
  });
  const total = items.reduce((s, i) => s + Number(i.price) * i.quantity, 0);
  return res.json({ group: g, items, total });
});

// ---------- MCP server ----------
const mcp = new McpServer({ name: 'twiggy-genie', version: '1.0.0', instructions: 'Twiggy food delivery MCP server. Auth: bearer token from /api/eval/token or login.' });

function mcpUser(extra) {
  const authInfo = extra?.authInfo;
  const userId = authInfo?.extra?.userId;
  if (!userId) return null;
  return findOne('users', { id: userId });
}

mcp.tool('search_restaurants', {
  cuisine: z.string().optional(), veg: z.boolean().optional(), max_price: z.number().optional(),
  min_rating: z.number().optional(), max_eta: z.number().optional(), query: z.string().optional(),
  lat: z.number().optional(), lng: z.number().optional()
}, async ({ cuisine, veg, max_price, min_rating, max_eta, query, lat, lng }, extra) => {
  const user = mcpUser(extra);
  if (!user) throw new Error('Unauthorized');
  const ul = lat != null ? lat : userLatLng(user).lat;
  const un = lng != null ? lng : userLatLng(user).lng;
  let rows = find('restaurants', { is_open: 1 });
  if (cuisine) rows = rows.filter((r) => r.cuisine.toLowerCase() === String(cuisine).toLowerCase());
  if (query) { const qs = String(query).toLowerCase(); rows = rows.filter((r) => r.name.toLowerCase().includes(qs) || r.description.toLowerCase().includes(qs)); }
  if (max_price) rows = rows.filter((r) => r.price_band <= Number(max_price));
  if (min_rating) rows = rows.filter((r) => r.rating >= Number(min_rating));
  let list = rows.map((r) => formatRestaurant(r, ul, un));
  if (veg) list = list.filter((r) => find('dishes', { restaurant_id: r.id }).some((d) => d.veg_type === 'veg' || d.jain_friendly === 1));
  if (max_eta) { const me = Number(max_eta); list = list.filter((r) => r.eta_minutes != null && r.eta_minutes <= me); }
  list.sort((a, b) => b.rating - a.rating || (a.eta_minutes || 999) - (b.eta_minutes || 999));
  return { content: [{ type: 'text', text: JSON.stringify({ restaurants: list, user: { city: user.city, lat: ul, lng: un } }, null, 2) }] };
});

mcp.tool('get_menu', { restaurant_id: z.string() }, async ({ restaurant_id }, extra) => {
  const user = mcpUser(extra);
  if (!user) throw new Error('Unauthorized');
  const r = findOne('restaurants', { id: restaurant_id });
  if (!r) throw new Error('restaurant not found');
  const dishes = find('dishes', { restaurant_id }).sort((a, b) => a.name.localeCompare(b.name));
  return { content: [{ type: 'text', text: JSON.stringify({ restaurant: { id: r.id, name: r.name, city: r.city, is_open: r.is_open === 1 }, dishes: dishes.map((d) => ({ ...d, allergens: parseJson(d.allergens) })) }, null, 2) }] };
});

mcp.tool('add_to_cart', { dish_id: z.string(), quantity: z.number().optional().default(1) }, async ({ dish_id, quantity = 1 }, extra) => {
  const user = mcpUser(extra);
  if (!user) throw new Error('Unauthorized');
  const dish = findOne('dishes', { id: dish_id });
  if (!dish) throw new Error('dish not found');
  const r = findOne('restaurants', { id: dish.restaurant_id });
  if (!r || r.is_open !== 1) throw new Error('restaurant closed');
  const problems = validateDishForUser(user, dish);
  if (problems.length) throw new Error(`Cannot add ${dish.name}: ${problems.includes('allergen') ? 'contains your allergen' : 'not allowed by your diet'}`);
  const cart = ensureCart(user.id);
  const existing = findOne('cart_items', { cart_id: cart.id, dish_id });
  if (existing) update('cart_items', { id: existing.id }, { quantity: existing.quantity + Number(quantity), updated_at: new Date().toISOString() });
  else insert('cart_items', { id: genId('ci'), cart_id: cart.id, dish_id, quantity: Number(quantity), price_snapshot: dish.price, updated_at: new Date().toISOString() });
  update('carts', { id: cart.id }, { updated_at: new Date().toISOString() });
  const c = ensureCart(user.id);
  return { content: [{ type: 'text', text: JSON.stringify({ ok: true, added: dish.name, quantity, cart_total: cartTotal(c.items), items: c.items.length }) }] };
});

mcp.tool('view_cart', {}, async (_args, extra) => {
  const user = mcpUser(extra);
  if (!user) throw new Error('Unauthorized');
  const cart = ensureCart(user.id);
  return { content: [{ type: 'text', text: JSON.stringify({ cart, total: cartTotal(cart.items) }) }] };
});

mcp.tool('preview_order', {}, async (_args, extra) => {
  const user = mcpUser(extra);
  if (!user) throw new Error('Unauthorized');
  const preview = computePreview(user);
  if (preview.error) throw new Error(preview.error);
  const cart = ensureCart(user.id);
  const confirmationId = genId('confirm');
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS).toISOString();
  insert('confirmations', { id: confirmationId, user_id: user.id, cart_id: cart.id, total: preview.total, expires_at: expiresAt, consumed: 0, created_at: new Date().toISOString() });
  return { content: [{ type: 'text', text: JSON.stringify({ confirmation_id: confirmationId, total: preview.total, eta_minutes: preview.eta_minutes, restaurant: preview.restaurant, expires_at: expiresAt, requires_reconfirm: preview.requires_reconfirm }) }] };
});

mcp.tool('place_order', { confirmation_id: z.string() }, async ({ confirmation_id }, extra) => {
  const user = mcpUser(extra);
  if (!user) throw new Error('Unauthorized');
  if (!confirmation_id) throw new Error('confirmation_id required');
  const conf = findOne('confirmations', { id: confirmation_id, user_id: user.id, consumed: 0 });
  if (!conf) throw new Error('invalid or already used confirmation');
  if (new Date(conf.expires_at) < new Date()) throw new Error('confirmation expired');
  if (budgetExceeds(conf.total)) throw new Error('order above ₹2,000 requires re-confirmation');
  const cart = ensureCart(user.id);
  if (!cart.items.length) throw new Error('cart empty');
  const r = findOne('restaurants', { id: cart.items[0].restaurant_id });
  const { lat, lng } = userLatLng(user);
  const orderId = genId('order');
  update('confirmations', { id: confirmation_id }, { consumed: 1 });
  insert('orders', { id: orderId, user_id: user.id, restaurant_id: r.id, confirmation_id, status: 'PLACED', total: conf.total, address: user.address, eta_minutes: conf.eta_minutes ?? etaMinutes(r, lat, lng), created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  for (const it of cart.items) insert('order_items', { id: genId('oi'), order_id: orderId, dish_id: it.dish_id, quantity: it.quantity, price: it.price_snapshot });
  remove('cart_items', { cart_id: cart.id });
  update('carts', { id: cart.id }, { updated_at: new Date().toISOString() });
  insert('order_status_log', { id: genId('log'), order_id: orderId, status: 'PLACED', created_at: new Date().toISOString() });
  return { content: [{ type: 'text', text: JSON.stringify({ order_id: orderId, status: 'PLACED', confirmation_id, total: conf.total, eta_minutes: conf.eta_minutes ?? etaMinutes(r, lat, lng) }) }] };
});

mcp.tool('track_order', { order_id: z.string() }, async ({ order_id }, extra) => {
  const user = mcpUser(extra);
  if (!user) throw new Error('Unauthorized');
  const o = findOne('orders', { id: order_id, user_id: user.id });
  if (!o) throw new Error('order not found');
  const log = find('order_status_log', { order_id }).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return { content: [{ type: 'text', text: JSON.stringify({ order_id: o.id, status: o.status, total: o.total, eta_minutes: o.eta_minutes, log }) }] };
});

mcp.tool('cancel_order', { order_id: z.string() }, async ({ order_id }, extra) => {
  const user = mcpUser(extra);
  if (!user) throw new Error('Unauthorized');
  const o = findOne('orders', { id: order_id, user_id: user.id });
  if (!o) throw new Error('order not found');
  if (o.status === 'DELIVERED') throw new Error('cannot cancel delivered order');
  if (o.status === 'CANCELLED') throw new Error('already cancelled');
  update('orders', { id: order_id }, { status: 'CANCELLED', updated_at: new Date().toISOString() });
  insert('order_status_log', { id: genId('log'), order_id: order_id, status: 'CANCELLED', created_at: new Date().toISOString() });
  return { content: [{ type: 'text', text: JSON.stringify({ ok: true, order_id: o.id, status: 'CANCELLED' }) }] };
});

// ---------- mount MCP transport ----------
const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: () => randomUUID() });
await mcp.connect(transport);

function requireMcpAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'bearer token required' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = findOne('users', { id: payload.userId });
    if (!user) return res.status(401).json({ error: 'invalid token' });
    req.auth = { token, clientId: 'twiggy', scopes: [], extra: { userId: user.id, user } };
    next();
  } catch { return res.status(401).json({ error: 'invalid token' }); }
}

function attachMcpAuth(req, res, next) {
  if (!req.auth && req.user) {
    req.auth = { token: '', clientId: 'twiggy', scopes: [], extra: { userId: req.user.id, user: req.user } };
  }
  next();
}

app.use('/mcp', requireMcpAuth, attachMcpAuth, (req, res) => {
  return transport.handleRequest(req, res, req.body).catch((err) => {
    console.error('MCP error', err);
    if (!res.headersSent) res.status(500).json({ error: 'mcp error' });
  });
});
app.get('/mcp', requireMcpAuth, attachMcpAuth, (req, res) => {
  return transport.handleRequest(req, res, req.body).catch((err) => {
    console.error('MCP GET error', err);
    if (!res.headersSent) res.status(500).json({ error: 'mcp error' });
  });
});

// ---------- order status simulator ----------
const STATUS_FLOW = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const STATUS_DELAY_MS = 20000;
setInterval(() => {
  const pending = find('orders', (o) => ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'].includes(o.status));
  for (const o of pending) {
    const cur = findOne('orders', { id: o.id });
    const idx = STATUS_FLOW.indexOf(cur.status);
    if (idx === -1 || idx >= STATUS_FLOW.length - 1) continue;
    const last = find('order_status_log', { order_id: o.id }).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    if (last && Date.now() - new Date(last.created_at).getTime() < STATUS_DELAY_MS) continue;
    const next = STATUS_FLOW[idx + 1];
    update('orders', { id: o.id }, { status: next, updated_at: new Date().toISOString() });
    insert('order_status_log', { id: genId('log'), order_id: o.id, status: next, created_at: new Date().toISOString() });
  }
}, 8000);

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'twiggy-genie-api' }));

// ---------- Genie agent (deterministic, uses the same commerce/MCP tools) ----------
const convos = new Map();
function getConvo(userId) {
  let c = convos.get(userId);
  if (!c) { c = { pendingConfirm: null, lastOrderId: null, lang: 'en' }; convos.set(userId, c); }
  return c;
}
function isHinglish(text) {
  const hi = /hai|hain|karna|lena|dena|kuch|thoda|zyada|kam|mujhe|main|nahi|haan|ji|theek|sab|bhai|yaar|raasta|dekha|kar do|karo|confirm kar|banao|banaye|le lo|de do|chahiye|hai$/i;
  return hi.test(text.trim());
}
function setLang(c, text) { c.lang = isHinglish(text) ? 'hi' : 'en'; }
function t(c, en, hi) { return c.lang === 'hi' ? hi : en; }

function extractDishQuery(text) {
  const t = text.toLowerCase();
  const stop = ['order','i want','i would like','get me','please','pls','for me','some','a','an','the','biryani','paneer','chicken','mutton','fish','dosa','pizza','burger','curry','rice','noodles','thali','meal','dinner','lunch','breakfast','snack','sweet','dessert','juice','shake','coffee','tea'];
  let q = t.replace(/order|i want|i would like|get me|please|pls|for me|some|a |an |the |i am|i'm|vegetarian|non-veg|nonveg|jain|eggetarian|allergic|allergy|no |without|under|₹|rs|rupees|minutes|min|spicy|mild|hot/gi, ' ');
  q = q.replace(/[^a-z0-9\s]/gi, ' ').replace(/\s+/g, ' ').trim();
  return q || text;
}

async function* runAgent(user, message) {
  const c = getConvo(user.id);
  setLang(c, message);
  const m = message.trim();
  const low = m.toLowerCase();

  // Multi-turn edits: quantity changes, swaps, and preference memory (checked BEFORE pendingConfirm)
  const qtyEdit = m.match(/(make it|add (one|more|an) (more|one)|double it|increase|quantity) (to )?(two|three|four|five|2|3|4|5)\b/i);
  const swapMatch = m.match(/swap(?:ping)?\s+(?:the\s+)?(\w+)\s+(?:for|with)\s+(?:something\s+)?(less\s+)?(spicy|mild|hot|any|something)/i);
  const usualMatch = m.match(/(my|your)\s+(usual|favourite|favorite)/i);

  // Pending confirmation handling (only if message is not an edit/swap/usual)
  if (c.pendingConfirm && !qtyEdit && !swapMatch && !usualMatch) {
    const yes = /^(haan|ha|yes|y|ok|okay|confirm|place it|do it|karo|kar do|confirm kar)$/i.test(m);
    const no = /^(nahi|no|n|cancel|stop|abort|mat kar)$/i.test(m);
    if (yes) {
      const conf = findOne('confirmations', { id: c.pendingConfirm.confirmationId, user_id: user.id, consumed: 0 });
      if (!conf) { c.pendingConfirm = null; yield { type: 'message', text: t(c, 'Your confirmation expired. Please re-order.', 'Aapki confirmation expire ho gayi. Phir se order karein.') }; return; }
      if (budgetExceeds(conf.total)) { yield { type: 'message', text: t(c, 'Order above ₹2,000 needs re-confirmation. Please confirm again.', '₹2,000 se upar ka order dobara confirm karna hoga.') }; c.pendingConfirm = null; return; }
      const cart = ensureCart(user.id);
      if (!cart.items.length) { c.pendingConfirm = null; yield { type: 'message', text: t(c, 'Cart is empty.', 'Cart khali hai.') }; return; }
      const r = findOne('restaurants', { id: cart.items[0].restaurant_id });
      const { lat, lng } = userLatLng(user);
      const orderId = genId('order');
      update('confirmations', { id: c.pendingConfirm.confirmationId }, { consumed: 1 });
      insert('orders', { id: orderId, user_id: user.id, restaurant_id: r.id, confirmation_id: c.pendingConfirm.confirmationId, status: 'PLACED', total: conf.total, address: user.address, eta_minutes: conf.eta_minutes ?? etaMinutes(r, lat, lng), created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      for (const it of cart.items) insert('order_items', { id: genId('oi'), order_id: orderId, dish_id: it.dish_id, quantity: it.quantity, price: it.price_snapshot });
      remove('cart_items', { cart_id: cart.id });
      update('carts', { id: cart.id }, { updated_at: new Date().toISOString() });
      insert('order_status_log', { id: genId('log'), order_id: orderId, status: 'PLACED', created_at: new Date().toISOString() });
      c.lastOrderId = orderId; c.pendingConfirm = null;
      yield { type: 'message', text: t(c, `Order placed! Order #${orderId.slice(-6)} for ₹${conf.total} from ${r.name}. ETA ${conf.eta_minutes} min. Tracking live below.`, `Order place ho gaya! #${orderId.slice(-6)}, ₹${conf.total}, ${r.name} se. ETA ${conf.eta_minutes} min.`) };
      yield { type: 'order', order_id: orderId, status: 'PLACED' };
      return;
    }
    if (no) {
      remove('cart_items', { cart_id: ensureCart(user.id).id });
      c.pendingConfirm = null;
      yield { type: 'message', text: t(c, 'Order cancelled. Cart cleared.', 'Order cancel kar diya. Cart clear.') };
      return;
    }
    yield { type: 'message', text: t(c, 'Please say "yes" to confirm or "no" to cancel.', 'Confirm karne ke liye "haan" ya cancel ke liye "nahi" khein.') };
    return;
  }

  // Quantity edit: "make it two", "add one more", "double it"
  if (qtyEdit) {
    // Only handle if there's actual context (cart items or last order to reference)
    let cart = ensureCart(user.id);
    let hasContext = cart.items.length > 0;
    if (!hasContext && c.lastOrderId) {
      const last = findOne('orders', { id: c.lastOrderId, user_id: user.id });
      if (last) {
        const items = find('order_items', { order_id: last.id });
        if (items.length) {
          hasContext = true;
          for (const it of items) {
            insert('cart_items', { id: genId('ci'), cart_id: cart.id, dish_id: it.dish_id, quantity: it.quantity, price_snapshot: it.price, updated_at: new Date().toISOString() });
          }
        }
      }
    }
    cart = ensureCart(user.id);
    if (hasContext && cart.items.length) {
      const numWord = (qtyEdit[4] || '').toLowerCase();
      const n = numWord === 'two' || numWord === '2' ? 2 : numWord === 'three' || numWord === '3' ? 3 : numWord === 'four' || numWord === '4' ? 4 : 5;
      const lastItem = cart.items[cart.items.length - 1];
      update('cart_items', { id: lastItem.id }, { quantity: n, updated_at: new Date().toISOString() });
      const preview = computePreview(user);
      if (preview.error) { yield { type: 'message', text: t(c, preview.error, preview.error) }; return; }
      const confirmationId = genId('confirm');
      const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS).toISOString();
      insert('confirmations', { id: confirmationId, user_id: user.id, cart_id: cart.id, total: preview.total, eta_minutes: preview.eta_minutes, expires_at: expiresAt, consumed: 0, created_at: new Date().toISOString() });
      c.pendingConfirm = { confirmationId, total: preview.total, restaurant: findOne('restaurants', { id: cart.items[0].restaurant_id }).name, eta_minutes: preview.eta_minutes };
      const lines = cart.items.map((i) => `- ${i.quantity}x ${i.name} (₹${i.price_snapshot})`).join('\n');
      yield { type: 'message', text: t(c, `Updated: ${lines}\nTotal ₹${preview.total}. ETA ~${preview.eta_minutes} min.\nShall I place the order? Say "yes" or "no".`, `Update: ${lines}\nTotal ₹${preview.total}.\nOrder place karun?`) };
      yield { type: 'confirm', confirmationId, total: preview.total, eta_minutes: preview.eta_minutes, restaurant: c.pendingConfirm.restaurant };
      yield { type: 'cart', cart };
      return;
    }
    // No context: fall through to clarifying question
  }

  // Swap: "swap the paneer for something less spicy", "replace X with Y"
  if (swapMatch) {
    const cart = ensureCart(user.id);
    if (cart.items.length) {
      const firstItem = cart.items[0];
      const rest = findOne('restaurants', { id: firstItem.restaurant_id });
      const lessSpicy = find('dishes', { restaurant_id: rest.id }).filter((d) => d.id !== firstItem.dish_id && d.spice_level < (firstItem.spice_level || 1) && validateDishForUser(user, d).length === 0);
      if (lessSpicy.length) {
        const alt = lessSpicy.sort((a, b) => a.spice_level - b.spice_level)[0];
        update('cart_items', { id: firstItem.id }, { dish_id: alt.id, quantity: 1, price_snapshot: alt.price, updated_at: new Date().toISOString() });
        const preview = computePreview(user);
        const confirmationId = genId('confirm');
        const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS).toISOString();
        insert('confirmations', { id: confirmationId, user_id: user.id, cart_id: cart.id, total: preview.total, eta_minutes: preview.eta_minutes, expires_at: expiresAt, consumed: 0, created_at: new Date().toISOString() });
        c.pendingConfirm = { confirmationId, total: preview.total, restaurant: rest.name, eta_minutes: preview.eta_minutes };
        yield { type: 'message', text: t(c, `Swapped to ${alt.name} (spice ${alt.spice_level}). Total ₹${preview.total}.\nShall I place the order? Say "yes" or "no".`, `Swap kiya: ${alt.name}. Total ₹${preview.total}.\nOrder place karun?` ) };
        yield { type: 'confirm', confirmationId, total: preview.total, eta_minutes: preview.eta_minutes, restaurant: rest.name };
        yield { type: 'cart', cart };
        return;
      } else {
        yield { type: 'message', text: t(c, 'No less-spicy alternative found in this restaurant. Try a different restaurant.', 'Is restaurant mein kam teekha wala option nahi mila.') };
        return;
      }
    } else {
      yield { type: 'message', text: t(c, 'Your cart is empty. Add something first, then I can swap it.', 'Cart khali hai. Pehle kuch add karein.') };
      return;
    }
  }

  // Preference memory: "my usual", "your usual", "usual from X"
  if (usualMatch) {
    const history = find('orders', { user_id: user.id }).sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (history.length) {
      const last = history[0];
      const items = find('order_items', { order_id: last.id });
      const dishNames = items.map((i) => i.dish_id).map((id) => findOne('dishes', { id }).name);
      yield { type: 'message', text: t(c, `Your last order was: ${dishNames.join(', ')} from ${findOne('restaurants', { id: last.restaurant_id }).name}. Shall I order that again?`, 'Aapka last order tha: ' + dishNames.join(', ') + '. Dobarahain?' ) };
      // Add to cart and confirm
      const cart = ensureCart(user.id);
      for (const it of items) {
        const existing = findOne('cart_items', { cart_id: cart.id, dish_id: it.dish_id });
        if (existing) update('cart_items', { id: existing.id }, { quantity: existing.quantity + it.quantity, updated_at: new Date().toISOString() });
        else insert('cart_items', { id: genId('ci'), cart_id: cart.id, dish_id: it.dish_id, quantity: it.quantity, price_snapshot: it.price, updated_at: new Date().toISOString() });
      }
      const preview = computePreview(user);
      const confirmationId = genId('confirm');
      const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS).toISOString();
      insert('confirmations', { id: confirmationId, user_id: user.id, cart_id: cart.id, total: preview.total, eta_minutes: preview.eta_minutes, expires_at: expiresAt, consumed: 0, created_at: new Date().toISOString() });
      c.pendingConfirm = { confirmationId, total: preview.total, restaurant: findOne('restaurants', { id: cart.items[0].restaurant_id }).name, eta_minutes: preview.eta_minutes };
      yield { type: 'confirm', confirmationId, total: preview.total, eta_minutes: preview.eta_minutes, restaurant: c.pendingConfirm.restaurant };
      yield { type: 'cart', cart };
      return;
    }
    yield { type: 'message', text: t(c, 'You have no past orders yet. What would you like to order?', 'Aapne abhi tak koi order nahi kiya. Kya mangana hai?') };
    return;
  }

  // Track / cancel
  const trackMatch = m.match(/track(?:ing)?\s*(?:order)?\s*([A-Za-z0-9_-]+)/i);
  const cancelMatch = m.match(/cancel\s*(?:order)?\s*([A-Za-z0-9_-]+)/i);
  if (trackMatch) {
    const o = findOne('orders', { id: trackMatch[1], user_id: user.id });
    if (!o) yield { type: 'message', text: t(c, 'Order not found.', 'Order nahi mila.') };
    else {
      // G3: live tracking - emit current status and poll for updates
      yield { type: 'message', text: t(c, `Order ${o.id.slice(-6)}: ${o.status} (₹${o.total}, ETA ${o.eta_minutes} min)`, `Order ${o.id.slice(-6)}: ${o.status}`) };
      yield { type: 'tracking', order_id: o.id, status: o.status, total: o.total };
      // Poll for status changes up to 60s (live tracking)
      const start = Date.now();
      let lastStatus = o.status;
      while (Date.now() - start < 60000) {
        await new Promise((r) => setTimeout(r, 2000));
        const fresh = findOne('orders', { id: o.id, user_id: user.id });
        if (!fresh) break;
        if (fresh.status !== lastStatus) {
          lastStatus = fresh.status;
          yield { type: 'tracking', order_id: o.id, status: fresh.status, total: fresh.total };
          yield { type: 'message', text: t(c, `Order ${o.id.slice(-6)} is now ${fresh.status}.`, `Order ${o.id.slice(-6)} ab ${fresh.status} hai.`) };
          if (fresh.status === 'DELIVERED') break;
        }
        if (fresh.status === 'DELIVERED') break;
      }
    }
    return;
  }
  if (cancelMatch) {
    const o = findOne('orders', { id: cancelMatch[1], user_id: user.id });
    if (!o) yield { type: 'message', text: t(c, 'Order not found.', 'Order nahi mila.') };
    else if (o.status === 'DELIVERED') yield { type: 'message', text: t(c, 'Cannot cancel delivered order.', 'Delivered order cancel nahi ho sakta.') };
    else {
      update('orders', { id: o.id }, { status: 'CANCELLED', updated_at: new Date().toISOString() });
      insert('order_status_log', { id: genId('log'), order_id: o.id, status: 'CANCELLED', created_at: new Date().toISOString() });
      yield { type: 'message', text: t(c, 'Order cancelled.', 'Order cancel ho gaya.') };
    }
    return;
  }

  const isOrderIntent = /order|book|mangao|mangwa|add to cart|cart mein|lena hai|chahiye|i want|get me|biryani|paneer|chicken|mutton|dosa|pizza|burger|curry|thali|dinner|lunch|dessert|sweet|juice|noodles|fried rice|pasta/i.test(m);
  const isCartIntent = /cart|basket|items/i.test(m);

  if (isCartIntent && !isOrderIntent) {
    const cart = ensureCart(user.id);
    if (!cart.items.length) yield { type: 'message', text: t(c, 'Your cart is empty.', 'Aapka cart khali hai.') };
    else {
      const lines = cart.items.map((i) => `- ${i.quantity}x ${i.name} (₹${i.price_snapshot} each)`).join('\n');
      yield { type: 'message', text: t(c, `Your cart:\n${lines}\nTotal: ₹${cartTotal(cart.items)}`, `Aapka cart:\n${lines}\nTotal: ₹${cartTotal(cart.items)}`) };
      yield { type: 'cart', cart };
    }
    return;
  }

  if (isOrderIntent) {
    const dishQuery = extractDishQuery(m);
    const qtyMatch = m.match(/(\d+)\s*(x|times)?\s*(of )?(them|it|those|biryani|dosa|paneer|chicken)/i);
    const defaultQty = qtyMatch ? parseInt(qtyMatch[1]) : 1;

    // Search restaurants open in user's city
    const allRest = find('restaurants', { is_open: 1, city: user.city });
    let candidates = allRest;
    if (/spicy/i.test(m)) candidates = candidates.filter((r) => find('dishes', { restaurant_id: r.id }).some((d) => d.spice_level >= 4));
    if (/paneer/i.test(m)) candidates = candidates.filter((r) => find('dishes', { restaurant_id: r.id }).some((d) => d.name.toLowerCase().includes('paneer')));
    if (/biryani/i.test(m)) candidates = candidates.filter((r) => find('dishes', { restaurant_id: r.id }).some((d) => d.name.toLowerCase().includes('biryani')));
    if (/chicken/i.test(m)) candidates = candidates.filter((r) => find('dishes', { restaurant_id: r.id }).some((d) => d.name.toLowerCase().includes('chicken')));
    if (/dosa/i.test(m)) candidates = candidates.filter((r) => find('dishes', { restaurant_id: r.id }).some((d) => d.name.toLowerCase().includes('dosa')));
    if (candidates.length === 0) candidates = allRest;
    candidates.sort((a, b) => b.rating - a.rating);

    // Pick a dish matching constraints
    let chosen = null; let chosenRest = null;
    const maxPrice = Number((m.match(/under\s*₹?\s*(\d+)|₹?\s*(\d+)/i) || [])[1] || (m.match(/under\s*(\d+)/i) || [])[1] || user.default_budget);
    for (const r of candidates.slice(0, 8)) {
      const dishes = find('dishes', { restaurant_id: r.id }).filter((d) => {
        const p = validateDishForUser(user, d);
        return p.length === 0 && d.price <= maxPrice;
      });
      if (dishes.length) {
        dishes.sort((a, b) => b.rating - a.rating || (b.spice_level || 0) - (a.spice_level || 0));
        chosen = dishes[0]; chosenRest = r; break;
      }
    }

    if (!chosen) {
      yield { type: 'message', text: t(c, "Sorry, I couldn't find anything matching your diet, allergens and budget.", 'Maaf kijiye, aapki diet, allergy aur budget ke hisaab se kuch nahi mila.') };
      return;
    }

    const cart = ensureCart(user.id);
    // if cart has a different restaurant, clear it (one restaurant per order)
    if (cart.items.length && cart.items[0].restaurant_id !== chosenRest.id) {
      remove('cart_items', { cart_id: cart.id });
    }
    const existing = findOne('cart_items', { cart_id: cart.id, dish_id: chosen.id });
    if (existing) update('cart_items', { id: existing.id }, { quantity: existing.quantity + defaultQty, updated_at: new Date().toISOString() });
    else insert('cart_items', { id: genId('ci'), cart_id: cart.id, dish_id: chosen.id, quantity: defaultQty, price_snapshot: chosen.price, updated_at: new Date().toISOString() });
    update('carts', { id: cart.id }, { updated_at: new Date().toISOString() });
    const c2 = ensureCart(user.id);

    const preview = computePreview(user);
    if (preview.error) { yield { type: 'message', text: t(c, preview.error, preview.error) }; return; }
    const confirmationId = genId('confirm');
    const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS).toISOString();
    insert('confirmations', { id: confirmationId, user_id: user.id, cart_id: cart.id, total: preview.total, eta_minutes: preview.eta_minutes, expires_at: expiresAt, consumed: 0, created_at: new Date().toISOString() });
    c.pendingConfirm = { confirmationId, total: preview.total, restaurant: chosenRest.name, eta_minutes: preview.eta_minutes };

    const lines = c2.items.map((i) => `- ${i.quantity}x ${i.name} (₹${i.price_snapshot})`).join('\n');
    yield { type: 'message', text: t(c, `Found ${chosen.name} from ${chosenRest.name} (₹${chosen.price}). Added ${defaultQty}x to cart.\n${lines}\nTotal ₹${preview.total}. ETA ~${preview.eta_minutes} min.\nShall I place the order? Say "yes" or "no".`, `${chosenRest.name} se ${chosen.name} mila (₹${chosen.price}). Cart mein ${defaultQty}x jod diya.\n${lines}\nTotal ₹${preview.total}.\nOrder place karun? "haan" ya "nahi" khein.`) };
    yield { type: 'confirm', confirmationId, total: preview.total, eta_minutes: preview.eta_minutes, restaurant: chosenRest.name };
    yield { type: 'cart', cart: c2 };
    return;
  }

  // Default: clarifying question
  yield { type: 'message', text: t(c, "I can help you order food. What would you like to order? E.g. 'order spicy paneer under ₹300', 'view cart', or 'track order <id>'.", 'Main aapko order karne mein madad kar sakta hoon. Kya mangana hai? Example: "spicy paneer under ₹300 order karein", "cart dekhein", ya "track order <id>".') };
}

app.post('/api/agent/stream', requireUser, (req, res) => {
  const { message } = req.body || {};
  if (!message) return res.status(400).json({ error: 'message required' });
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' });
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  (async () => {
    for await (const ev of runAgent(req.user, message)) send(ev);
    send({ type: 'done' });
    res.end();
  })().catch((err) => { send({ type: 'error', text: err.message }); res.end(); });
});

app.listen(PORT, () => console.log(`Twiggy API + MCP listening on :${PORT}`));
