import { parseJson } from './db.js';

const DIET_ALLOWED_VEG_TYPE = {
  veg: ['veg'],
  jain: ['veg'],
  nonveg: ['veg', 'egg', 'nonveg'],
  eggetarian: ['veg', 'egg']
};

export function userAllergens(user) {
  return new Set(parseJson(user.allergens));
}

export function dishAllergens(dish) {
  return new Set(parseJson(dish.allergens));
}

export function dietAllows(diet, dish) {
  const allowed = DIET_ALLOWED_VEG_TYPE[diet] || DIET_ALLOWED_VEG_TYPE.nonveg;
  if (diet === 'jain') return dish.jain_friendly === 1;
  return allowed.includes(dish.veg_type);
}

export function hasAllergen(user, dish) {
  const ua = userAllergens(user);
  const da = dishAllergens(dish);
  for (const a of da) if (ua.has(a)) return true;
  return false;
}

export function validateDishForUser(user, dish) {
  const problems = [];
  if (!dietAllows(user.diet, dish)) problems.push('diet');
  if (hasAllergen(user, dish)) problems.push('allergen');
  return problems;
}

export function budgetExceedsReconfirmThreshold(total) {
  return total > 2000;
}

export const DIET_ALLOWED_VEG_TYPE_CONST = DIET_ALLOWED_VEG_TYPE;
