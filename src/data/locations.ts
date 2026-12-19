import { ItemCategory, LocationZone } from '../types/claimCheck';

export const LOCATION_ZONES: LocationZone[] = [
  {
    id: 'central-library',
    name: 'Central Library',
    area: 'North Core',
    lat: 37.7812,
    lng: -122.4112,
    suggestedHandoverSpot: 'Main circulation desk (Level 1)',
  },
  {
    id: 'student-union',
    name: 'Civic Union Hall',
    area: 'Central Plaza',
    lat: 37.7791,
    lng: -122.4148,
    suggestedHandoverSpot: 'Front security reception desk',
  },
  {
    id: 'north-transit',
    name: 'North Transit Hub',
    area: 'Rail Concourse',
    lat: 37.7854,
    lng: -122.4085,
    suggestedHandoverSpot: 'Station attendant booth B',
  },
  {
    id: 'science-hall',
    name: 'Science & Lab Pavilion',
    area: 'East Quad',
    lat: 37.7785,
    lng: -122.4052,
    suggestedHandoverSpot: 'Atrium concierge counter',
  },
  {
    id: 'west-garage',
    name: 'West Parking Garage',
    area: 'West Annex',
    lat: 37.7768,
    lng: -122.4216,
    suggestedHandoverSpot: 'Pay kiosk attendant window',
  },
  {
    id: 'main-quad',
    name: 'Botanical Courtyard',
    area: 'South Gardens',
    lat: 37.7746,
    lng: -122.4126,
    suggestedHandoverSpot: 'Courtyard café pickup counter',
  },
];

export const ITEM_CATEGORIES: ItemCategory[] = [
  'Electronics',
  'Keys & Access',
  'Bags & Wallets',
  'Eyewear',
  'Drinkware',
  'Jewelry & Watches',
  'Documents & IDs',
  'Clothing',
  'Other',
];

export const ITEM_COLORS: string[] = [
  'Black',
  'Charcoal',
  'Brown',
  'Silver',
  'Blue',
  'Green',
  'Tortoiseshell',
  'White',
  'Red',
  'Tan',
  'Mixed / Other',
];

export function getZoneById(zoneId: string): LocationZone {
  return LOCATION_ZONES.find((z) => z.id === zoneId) || LOCATION_ZONES[0];
}

export function distanceBetweenZonesKm(zoneAId: string, zoneBId: string): number {
  if (zoneAId === zoneBId) return 0;
  const a = getZoneById(zoneAId);
  const b = getZoneById(zoneBId);
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  const d = 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(d * 10) / 10;
}
