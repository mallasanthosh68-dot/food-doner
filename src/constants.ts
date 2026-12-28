import type {
  Allergen,
  DietaryTag,
  DonorType,
  FoodCategory,
  ImageKey,
  OrgType,
  StorageTemp,
} from './types';

export const IMAGE_MAP: Record<ImageKey, string> = {
  bakery: '/images/bakery.jpg',
  produce: '/images/produce.jpg',
  meals: '/images/meals.jpg',
  fruit: '/images/fruit.jpg',
  cafe: '/images/cafe.jpg',
  hero: '/images/hero.jpg',
};

export const CATEGORIES: { value: FoodCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All fresh food' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'produce', label: 'Produce' },
  { value: 'meals', label: 'Cooked meals' },
  { value: 'fruit', label: 'Orchard fruit' },
  { value: 'cafe', label: 'Cafe boxes' },
];

export const DONOR_TYPES: DonorType[] = [
  'Bakery',
  'Restaurant',
  'Grocery',
  'Community Kitchen',
  'Event Caterer',
  'Neighbor',
];

export const ORG_TYPES: OrgType[] = [
  'Shelter',
  'Community Kitchen',
  'NGO',
  'Student Hostel',
  'Neighborhood Group',
];

export const DIETARY_OPTIONS: DietaryTag[] = [
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Halal',
  'Dairy-Free',
  'Nut-Free',
];

export const ALLERGEN_OPTIONS: Allergen[] = [
  'Gluten',
  'Dairy',
  'Nuts',
  'Soy',
  'Eggs',
  'Sesame',
];

export const STORAGE_TEMPS: StorageTemp[] = ['Hot', 'Chilled', 'Room temp'];

export function formatTimeRemaining(isoEnd: string): {
  label: string;
  urgent: boolean;
  minutesLeft: number;
} {
  const diffMs = Date.parse(isoEnd) - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return { label: 'Pickup ended', urgent: false, minutesLeft: 0 };
  }
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) {
    return { label: `${mins}m left`, urgent: true, minutesLeft: mins };
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 2) {
    return {
      label: remMins > 0 ? `${hours}h ${remMins}m left` : `${hours}h left`,
      urgent: true,
      minutesLeft: mins,
    };
  }
  if (hours < 24) {
    return { label: `${hours}h left`, urgent: false, minutesLeft: mins };
  }
  const days = Math.floor(hours / 24);
  return { label: `${days}d left`, urgent: false, minutesLeft: mins };
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function mapsSearchUrl(pickupLocation: string, area: string, lat?: number, lng?: number): string {
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pickupLocation}, ${area}`)}`;
}

export function downloadImpactCertificate(params: {
  donorName: string;
  mealsRescued: number;
  listingsCount: number;
}): void {
  const kgSaved = (params.mealsRescued * 0.45).toFixed(1);
  const co2Kg = (params.mealsRescued * 0.45 * 2.5).toFixed(1);
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const escapedName = params.donorName.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[ch] || ch;
  });

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>HarvestShare Impact Certificate — ${escapedName}</title>
<style>
  body { font-family: Georgia, serif; background: #fbf8f3; color: #1d261f; margin: 0; padding: 48px; }
  .sheet { max-width: 780px; margin: 0 auto; background: #fff; border: 2px solid #28523a; border-radius: 20px; padding: 48px; text-align: center; }
  .brand { font-size: 14px; text-transform: uppercase; letter-spacing: 0.16em; color: #28523a; font-family: system-ui, sans-serif; font-weight: 700; }
  h1 { font-size: 40px; margin: 16px 0 8px; }
  .name { font-size: 28px; color: #28523a; border-bottom: 1px solid #d8d0c4; display: inline-block; padding: 0 24px 8px; margin: 12px 0 28px; }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 28px 0; }
  .stat { background: #eff4ef; border-radius: 14px; padding: 20px; }
  .stat strong { display: block; font-size: 30px; color: #28523a; font-family: system-ui, sans-serif; }
  .stat span { font-size: 13px; color: #4c594f; font-family: system-ui, sans-serif; }
  .note { color: #566358; font-family: system-ui, sans-serif; font-size: 13px; margin-top: 28px; }
  @media print { body { background: #fff; padding: 0; } .no-print { display: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="brand">HarvestShare · Community Food Rescue</div>
    <h1>Impact Certificate</h1>
    <p>Awarded in recognition of surplus fresh food shared with neighbors</p>
    <div class="name">${escapedName}</div>
    <div class="stats">
      <div class="stat"><strong>${params.mealsRescued}</strong><span>portions rescued</span></div>
      <div class="stat"><strong>${kgSaved} kg</strong><span>est. fresh food saved</span></div>
      <div class="stat"><strong>${co2Kg} kg</strong><span>est. CO₂e avoided</span></div>
    </div>
    <p class="note">Based on ${params.listingsCount} active &amp; completed HarvestShare listings · Issued ${dateStr}<br/>Estimates use 0.45 kg food per portion and 2.5 kg CO₂e avoided per kg rescued.</p>
    <p class="no-print"><button onclick="window.print()" style="margin-top:20px;padding:12px 24px;border-radius:999px;border:0;background:#28523a;color:#fff;font-size:15px;cursor:pointer;">Print / Save as PDF</button></p>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `harvestshare-impact-${params.donorName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function attachLightDismissFallback(dialog: HTMLDialogElement | null): () => void {
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
    return () => {};
  }
  const handleClick = (event: MouseEvent) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!inside) dialog.close();
  };
  dialog.addEventListener('click', handleClick);
  return () => dialog.removeEventListener('click', handleClick);
}
