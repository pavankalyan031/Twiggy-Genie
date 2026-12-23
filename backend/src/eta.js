function toRad(deg) { return (deg * Math.PI) / 180; }

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function travelMinutesKm(km) {
  return Math.ceil(km * 3) + 3;
}

export function etaMinutes(restaurant, userLat, userLng) {
  const travel = travelMinutesKm(haversineKm(restaurant.lat, restaurant.lng, userLat, userLng));
  return (restaurant.prep_minutes || 0) + travel;
}
