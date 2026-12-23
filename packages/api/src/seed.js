import path from 'path';
import fs from 'fs';
import { insert, genId, hashPassword, count } from './store.js';

const DATASET = path.join(process.cwd(), '..', '..', 'dataset', 'twiggy_genie_v1');
function load(name) { return JSON.parse(fs.readFileSync(path.join(DATASET, name), 'utf8')); }

function seed() {
  // Only seed if tables are empty (idempotent)
  if (count('restaurants') > 0) {
    console.log('Seed: restaurants already loaded, skipping.');
    return;
  }
  const restaurants = load('restaurants.json');
  const dishes = load('dishes.json');
  for (const r of restaurants) insert('restaurants', {
    id: r.id, name: r.name, city: r.city, cuisine: r.cuisine, description: r.description,
    lat: r.lat, lng: r.lng, rating: r.rating, open_hours: r.open_hours,
    is_open: r.is_open ? 1 : 0, price_band: r.price_band
  });
  for (const d of dishes) insert('dishes', {
    id: d.id, restaurant_id: d.restaurant_id, name: d.name, veg_type: d.veg_type,
    jain_friendly: d.jain_friendly ? 1 : 0, spice_level: d.spice_level,
    allergens: JSON.stringify(d.allergens || []), price: d.price,
    prep_minutes: d.prep_minutes, rating: d.rating
  });
  const demoId = genId('user');
  insert('users', { id: demoId, email: 'demo@twiggy.in', password_hash: hashPassword('demo123'), diet: 'veg', allergens: '[]', city: 'Bengaluru', address: '123 MG Road, Bengaluru', default_budget: 500 });
  console.log(`Seeded ${restaurants.length} restaurants and ${dishes.length} dishes. Demo user: demo@twiggy.in / demo123`);
}
seed();
