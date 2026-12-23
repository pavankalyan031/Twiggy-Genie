import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const DATA_DIR = path.join(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const TABLES = [
  'users', 'restaurants', 'dishes', 'carts', 'cart_items',
  'orders', 'order_items', 'order_status_log', 'confirmations',
  'groups', 'group_members', 'group_items'
];

function loadSeed() {
  const data = {};
  for (const t of TABLES) data[t] = [];
  return data;
}

let data = loadSeed();
let dirty = false;

function load() {
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      for (const t of TABLES) {
        if (Array.isArray(parsed[t])) data[t] = parsed[t];
      }
    } catch { /* ignore corrupt store, start fresh */ }
  }
  dirty = false;
}
function save() {
  if (!dirty) return;
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2));
  dirty = false;
}
setInterval(save, 5000);
process.on('exit', save);
process.on('SIGINT', () => { save(); process.exit(0); });
process.on('SIGTERM', () => { save(); process.exit(0); });

function matches(row, filter) {
  if (typeof filter === 'function') return filter(row);
  for (const [key, val] of Object.entries(filter)) {
    const cell = row[key];
    if (val == null) { if (cell != null) return false; continue; }
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      // operators: $eq, $ne, $gt, $gte, $lt, $lte, $like, $in
      if ('$eq' in val) { if (cell !== val.$eq) return false; continue; }
      if ('$ne' in val) { if (cell === val.$ne) return false; continue; }
      if ('$gt' in val) { if (!(cell > val.$gt)) return false; continue; }
      if ('$gte' in val) { if (!(cell >= val.$gte)) return false; continue; }
      if ('$lt' in val) { if (!(cell < val.$lt)) return false; continue; }
      if ('$lte' in val) { if (!(cell <= val.$lte)) return false; continue; }
      if ('$like' in val) {
        const re = new RegExp(String(val.$like).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        if (!re.test(String(cell))) return false;
        continue;
      }
      if ('$in' in val) { if (!Array.isArray(val.$in) || !val.$in.includes(cell)) return false; continue; }
      if (cell !== val) return false;
      continue;
    }
    if (cell !== val) return false;
  }
  return true;
}

function find(table, filter) {
  return data[table].filter((row) => matches(row, filter));
}
function findOne(table, filter) {
  return data[table].find((row) => matches(row, filter));
}
function insert(table, row) {
  const r = { ...row };
  data[table].push(r);
  dirty = true;
  return r;
}
function update(table, filter, changes) {
  let count = 0;
  for (const row of data[table]) {
    if (matches(row, filter)) {
      Object.assign(row, changes);
      count++;
      dirty = true;
    }
  }
  return count;
}
function remove(table, filter) {
  const before = data[table].length;
  data[table] = data[table].filter((row) => !matches(row, filter));
  if (data[table].length !== before) dirty = true;
  return before - data[table].length;
}
function count(table, filter) {
  return data[table].filter((row) => matches(row, filter)).length;
}

function exec(sql) {
  // No-op for DDL compatibility; schema is implicit.
  dirty = true;
}

function genId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
function hashPassword(pw) { return bcrypt.hashSync(pw, 10); }
function verifyPassword(pw, hash) { return bcrypt.compareSync(pw, hash); }
function parseJson(val) {
  if (val == null) return [];
  if (Array.isArray(val)) return val;
  try { return JSON.parse(val); } catch { return []; }
}

load();

export { data, find, findOne, insert, update, remove, count, exec, genId, save, STORE_PATH, TABLES, parseJson, hashPassword, verifyPassword };
