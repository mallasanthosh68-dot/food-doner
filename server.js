import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { initializeApp, getApps, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({
      projectId: firebaseConfig.projectId,
      credential:
        process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.K_SERVICE
          ? applicationDefault()
          : undefined,
    });

const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
const adminAuth = getAuth(adminApp);

const VALID_CATEGORIES = new Set(['bakery', 'produce', 'meals', 'fruit', 'cafe']);
const VALID_DONOR_TYPES = new Set([
  'Bakery',
  'Restaurant',
  'Grocery',
  'Community Kitchen',
  'Event Caterer',
  'Neighbor',
]);
const VALID_ORG_TYPES = new Set([
  'Shelter',
  'Community Kitchen',
  'NGO',
  'Student Hostel',
  'Neighborhood Group',
]);
const VALID_IMAGE_KEYS = new Set(['bakery', 'produce', 'meals', 'fruit', 'cafe', 'hero']);
const VALID_DIETARY = new Set([
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Halal',
  'Dairy-Free',
  'Nut-Free',
]);
const VALID_ALLERGENS = new Set(['Gluten', 'Dairy', 'Nuts', 'Soy', 'Eggs', 'Sesame']);
const VALID_STORAGE = new Set(['Hot', 'Chilled', 'Room temp']);
const VALID_PRICE_TYPES = new Set(['free', 'discounted']);

function cleanString(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function generatePickupCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `HS-${suffix}`;
}

function computeHoldExpiry(pickupWindowEndIso) {
  const now = Date.now();
  const windowEnd = Date.parse(pickupWindowEndIso);
  if (!Number.isFinite(windowEnd)) return new Date(now + 60 * 60 * 1000).toISOString();
  // Hold expires 60 minutes from booking or 20 minutes before window closes, whichever is earlier
  const sixtyMinsOut = now + 60 * 60 * 1000;
  const beforeClose = windowEnd - 20 * 60 * 1000;
  const target = Math.max(now + 15 * 60 * 1000, Math.min(sixtyMinsOut, beforeClose, windowEnd));
  return new Date(Math.min(target, windowEnd)).toISOString();
}

function buildSeedDonations() {
  const now = new Date();
  const addHours = (h) => new Date(now.getTime() + h * 60 * 60 * 1000).toISOString();
  const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const isoNow = now.toISOString();

  const end1 = addHours(1.25); // Flash rescue (< 90m)
  const end2 = addHours(4.5);
  const end3 = addHours(2.2);
  const end4 = addHours(6);
  const end5 = addHours(1.1); // Flash rescue (< 90m)
  const end6 = addHours(7.5);
  const end7 = addHours(5);

  return [
    {
      id: 'seed-bakery-sourdough',
      title: 'Artisan Sourdough & Morning Pastries',
      description:
        'Golden country sourdough boules, seeded multigrain loaves, and flaky butter croissants baked fresh this morning and still soft for dinner.',
      category: 'bakery',
      dietaryTags: ['Vegetarian', 'Nut-Free'],
      allergens: ['Gluten', 'Dairy', 'Eggs'],
      storageTemp: 'Room temp',
      preparedAtLabel: 'Baked today at 5:30 AM',
      reheatNote: 'Warm loaves at 180°C for 5 min for a crisp crust.',
      bulkRescue: false,
      donorName: 'Green Crumb Bakery',
      donorType: 'Bakery',
      ownerId: 'community-seed',
      area: 'Indiranagar',
      pickupLocation: 'Side service window, 12th Main Road',
      pickupWindowLabel: `Today, until ${formatTime(end1)}`,
      pickupWindowEnd: end1,
      freshnessNote: 'Packed in breathable paper bags',
      unitLabel: 'bakery bags',
      totalPortions: 12,
      remainingPortions: 5,
      waitlistCount: 0,
      priceType: 'free',
      suggestedPrice: 0,
      imageKey: 'bakery',
      status: 'available',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'seed-produce-crates',
      title: 'Farm-Fresh Seasonal Vegetable Crates',
      description:
        'Surplus heirloom tomatoes, crisp baby spinach, eggplants, carrots with tops, red bell peppers, and fresh coriander straight from this morning’s harvest.',
      category: 'produce',
      dietaryTags: ['Vegan', 'Vegetarian', 'Gluten-Free', 'Dairy-Free'],
      allergens: [],
      storageTemp: 'Room temp',
      preparedAtLabel: 'Harvested within 24 hours',
      reheatNote: 'Rinse greens before storing chilled in a damp towel.',
      bulkRescue: false,
      donorName: 'Sunrise Urban Growers',
      donorType: 'Grocery',
      ownerId: 'community-seed',
      area: 'Jayanagar',
      pickupLocation: 'Front courtyard stand, 4th Block Market',
      pickupWindowLabel: `Today, until ${formatTime(end2)}`,
      pickupWindowEnd: end2,
      freshnessNote: 'Bring a reusable tote bag',
      unitLabel: 'produce bags',
      totalPortions: 10,
      remainingPortions: 6,
      waitlistCount: 0,
      priceType: 'free',
      suggestedPrice: 0,
      imageKey: 'produce',
      status: 'available',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'seed-prepared-meals',
      title: 'Warm Saffron Rice & Chickpea Bowls',
      description:
        'Wholesome freshly cooked bowls with fragrant saffron basmati rice, spiced chickpeas, roasted sweet potatoes, sautéed greens, and fresh lime.',
      category: 'meals',
      dietaryTags: ['Vegan', 'Vegetarian', 'Gluten-Free', 'Halal', 'Dairy-Free'],
      allergens: [],
      storageTemp: 'Hot',
      preparedAtLabel: 'Cooked fresh at noon',
      reheatNote: 'Enjoy warm or refrigerate and reheat 2 minutes.',
      bulkRescue: false,
      donorName: 'Annapurna Community Kitchen',
      donorType: 'Community Kitchen',
      ownerId: 'community-seed',
      area: 'Koramangala',
      pickupLocation: 'Community pickup desk, 5th Block Park Gate',
      pickupWindowLabel: `Today, until ${formatTime(end3)}`,
      pickupWindowEnd: end3,
      freshnessNote: 'Sealed in compostable kraft boxes',
      unitLabel: 'meal boxes',
      totalPortions: 20,
      remainingPortions: 11,
      waitlistCount: 0,
      priceType: 'free',
      suggestedPrice: 0,
      imageKey: 'meals',
      status: 'available',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'seed-fruit-basket',
      title: 'Ripe Orchard Fruit Assortment',
      description:
        'Sweet golden mangoes, crisp apples, juicy oranges, pears, and ripe bananas — ideal for families, smoothies, or baking this week.',
      category: 'fruit',
      dietaryTags: ['Vegan', 'Vegetarian', 'Gluten-Free', 'Dairy-Free', 'Nut-Free'],
      allergens: [],
      storageTemp: 'Room temp',
      preparedAtLabel: 'Sorted fresh this morning',
      reheatNote: 'Eat ripe mangoes today; refrigerate apples & pears.',
      bulkRescue: false,
      donorName: 'Deccan Fresh Co-op',
      donorType: 'Grocery',
      ownerId: 'community-seed',
      area: 'Bandra West',
      pickupLocation: 'Co-op pickup shelf, Pali Hill Corner',
      pickupWindowLabel: `Today, until ${formatTime(end4)}`,
      pickupWindowEnd: end4,
      freshnessNote: 'Ready to eat today',
      unitLabel: 'fruit baskets',
      totalPortions: 8,
      remainingPortions: 4,
      waitlistCount: 0,
      priceType: 'free',
      suggestedPrice: 0,
      imageKey: 'fruit',
      status: 'available',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'seed-cafe-salads',
      title: 'Grain Salads & Whole-Wheat Wrap Boxes',
      description:
        'Freshly prepared barley herb salads, roasted vegetable wraps on whole-grain flatbread, and chilled seasonal fruit cups from our lunch counter.',
      category: 'cafe',
      dietaryTags: ['Vegetarian', 'Nut-Free'],
      allergens: ['Gluten', 'Dairy', 'Sesame'],
      storageTemp: 'Chilled',
      preparedAtLabel: 'Prepared today at 10:30 AM',
      reheatNote: 'Best served chilled within 24 hours.',
      bulkRescue: false,
      donorName: 'Terrace Table Cafe',
      donorType: 'Restaurant',
      ownerId: 'community-seed',
      area: 'Whitefield',
      pickupLocation: 'Main counter, mention "HarvestShare pickup"',
      pickupWindowLabel: `Today, until ${formatTime(end5)}`,
      pickupWindowEnd: end5,
      freshnessNote: 'Kept chilled at 4°C',
      unitLabel: 'surplus boxes',
      totalPortions: 14,
      remainingPortions: 3,
      waitlistCount: 0,
      priceType: 'discounted',
      suggestedPrice: 40,
      imageKey: 'cafe',
      status: 'available',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'seed-event-bulk',
      title: 'Corporate Lunch Veg Meal Trays (Bulk Rescue)',
      description:
        'Sealed catering trays of vegetable pulao, dal tadka, and mixed sabzi from an afternoon summit. Ideal for shelters, hostels, or volunteer teams.',
      category: 'meals',
      dietaryTags: ['Vegetarian', 'Gluten-Free', 'Halal'],
      allergens: ['Dairy'],
      storageTemp: 'Hot',
      preparedAtLabel: 'Cooked today at 12:15 PM',
      reheatNote: 'Held in insulated hot boxes; reheat above 74°C if serving later.',
      bulkRescue: true,
      donorName: 'Marigold Event Catering',
      donorType: 'Event Caterer',
      ownerId: 'community-seed',
      area: 'MG Road',
      pickupLocation: 'Service entrance, Residency Tower Lobby',
      pickupWindowLabel: `Today, until ${formatTime(end7)}`,
      pickupWindowEnd: end7,
      freshnessNote: 'Food-grade stainless & foil catering trays',
      unitLabel: 'meal packs',
      totalPortions: 60,
      remainingPortions: 40,
      waitlistCount: 0,
      priceType: 'free',
      suggestedPrice: 0,
      imageKey: 'meals',
      status: 'available',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'seed-hearth-bread',
      title: 'Evening Community Bread & Greens Bundle',
      description:
        'Leftover market greens paired with crusty country loaves and fresh herbs — assembled by neighborhood volunteers for evening household pickups.',
      category: 'produce',
      dietaryTags: ['Vegan', 'Vegetarian', 'Dairy-Free'],
      allergens: ['Gluten'],
      storageTemp: 'Room temp',
      preparedAtLabel: 'Packed this afternoon',
      reheatNote: 'Keep leafy greens cool once home.',
      bulkRescue: false,
      donorName: 'Hearth & Ladle Collective',
      donorType: 'Community Kitchen',
      ownerId: 'community-seed',
      area: 'HSR Layout',
      pickupLocation: 'Sector 2 Community Hall veranda',
      pickupWindowLabel: `Today, until ${formatTime(end6)}`,
      pickupWindowEnd: end6,
      freshnessNote: 'Bring a carry bag',
      unitLabel: 'bundles',
      totalPortions: 16,
      remainingPortions: 0,
      waitlistCount: 1,
      priceType: 'free',
      suggestedPrice: 0,
      imageKey: 'hero',
      status: 'claimed',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
  ];
}

function buildSeedRequests() {
  const now = new Date();
  const addHours = (h) => new Date(now.getTime() + h * 60 * 60 * 1000).toISOString();
  const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const isoNow = now.toISOString();
  const d1 = addHours(5);
  const d2 = addHours(10);
  const d3 = addHours(18);

  return [
    {
      id: 'seed-req-shelter',
      title: 'Vegetarian dinner packs for evening shelter',
      organizationName: 'Asha Night Shelter',
      organizationType: 'Shelter',
      ownerId: 'community-seed',
      area: 'Shivajinagar',
      dietaryNeeds: ['Vegetarian'],
      neededPortions: 35,
      fulfilledPortions: 12,
      neededByLabel: `Today, by ${formatTime(d1)}`,
      neededByIso: d1,
      notes: 'Rice, dal, rotis, or sealed meal boxes welcome. Volunteers can pick up within 3 km.',
      status: 'open',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'seed-req-hostel',
      title: 'Breakfast bread or fruit for 24 students',
      organizationName: 'Vidya Youth Hostel',
      organizationType: 'Student Hostel',
      ownerId: 'community-seed',
      area: 'Koramangala',
      dietaryNeeds: ['Vegetarian', 'Nut-Free'],
      neededPortions: 24,
      fulfilledPortions: 8,
      neededByLabel: `Tomorrow morning, ${formatTime(d2)}`,
      neededByIso: d2,
      notes: 'Day-old bakery loaves, buns, bananas, or apples work great for student breakfast.',
      status: 'open',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'seed-req-ngo',
      title: 'Fresh produce crates for weekly soup kitchen',
      organizationName: 'Seva Table Collective',
      organizationType: 'NGO',
      ownerId: 'community-seed',
      area: 'Jayanagar',
      dietaryNeeds: ['Vegan', 'Gluten-Free'],
      neededPortions: 20,
      fulfilledPortions: 5,
      neededByLabel: `By ${formatTime(d3)}`,
      neededByIso: d3,
      notes: 'Tomatoes, greens, carrots, onions, or ripe vegetables ready to cook same day.',
      status: 'open',
      isSeeded: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
  ];
}

let seedPromise = null;
async function ensureSeeded() {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const [donSnap, reqSnap] = await Promise.all([
        db.collection('donations').limit(1).get(),
        db.collection('requests').limit(1).get(),
      ]);
      const batch = db.batch();
      let wrote = false;
      if (donSnap.empty) {
        for (const item of buildSeedDonations()) {
          const { id, ...data } = item;
          batch.set(db.collection('donations').doc(id), data);
        }
        wrote = true;
      }
      if (reqSnap.empty) {
        for (const item of buildSeedRequests()) {
          const { id, ...data } = item;
          batch.set(db.collection('requests').doc(id), data);
        }
        wrote = true;
      }
      if (wrote) {
        await batch.commit();
        console.log('Seeded HarvestShare donations and request board.');
      }
    } catch (err) {
      console.warn('Skipping auto-seed:', err?.message || err);
    } finally {
      seedPromise = null;
    }
  })();
  return seedPromise;
}

// Auto-release unconfirmed holds whose holdExpiresAt has passed and notify waitlist
let releaseRunning = false;
async function releaseExpiredHolds() {
  if (releaseRunning) return;
  releaseRunning = true;
  try {
    const nowIso = new Date().toISOString();
    const snap = await db
      .collection('bookings')
      .where('status', '==', 'confirmed')
      .limit(40)
      .get();

    const expiredDocs = snap.docs.filter((doc) => {
      const data = doc.data();
      return !data.checkedInAt && data.holdExpiresAt && Date.parse(data.holdExpiresAt) <= Date.now();
    });

    for (const bDoc of expiredDocs) {
      const bRef = bDoc.ref;
      let releasedDonationId = null;
      await db.runTransaction(async (tx) => {
        const fresh = await tx.get(bRef);
        if (!fresh.exists) return;
        const b = fresh.data();
        if (b.status !== 'confirmed' || b.checkedInAt) return;
        const dRef = db.collection('donations').doc(b.donationId);
        const dSnap = await tx.get(dRef);
        if (dSnap.exists) {
          const d = dSnap.data();
          const restored = Math.min(d.totalPortions, d.remainingPortions + b.portions);
          const nextStatus = d.status === 'closed' ? 'closed' : 'available';
          tx.update(dRef, { remainingPortions: restored, status: nextStatus, updatedAt: nowIso });
          releasedDonationId = b.donationId;
        }
        tx.update(bRef, { status: 'expired', updatedAt: nowIso });
      });

      if (releasedDonationId) {
        await notifyWaitlistForDonation(releasedDonationId);
      }
    }
  } catch (err) {
    console.warn('Hold release sweep skipped:', err?.message || err);
  } finally {
    releaseRunning = false;
  }
}

async function notifyWaitlistForDonation(donationId) {
  try {
    const waiting = await db
      .collection('waitlist')
      .where('donationId', '==', donationId)
      .where('status', '==', 'waiting')
      .limit(20)
      .get();
    if (waiting.empty) return;
    const nowIso = new Date().toISOString();
    const batch = db.batch();
    for (const wDoc of waiting.docs) {
      batch.update(wDoc.ref, { status: 'notified', updatedAt: nowIso });
    }
    await batch.commit();
  } catch (err) {
    console.warn('Waitlist notification skipped:', err?.message || err);
  }
}

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in with Google to continue.' });
    return;
  }
  const idToken = header.slice(7).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.user = decoded;
    next();
  } catch (err) {
    console.error('Auth verification failed:', err?.message || err);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'harvestshare', timestamp: new Date().toISOString() });
});

app.get('/api/donations', async (_req, res) => {
  try {
    await ensureSeeded();
    await releaseExpiredHolds();
    const snap = await db.collection('donations').orderBy('createdAt', 'desc').limit(100).get();
    const items = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ donations: items });
  } catch (err) {
    console.error('GET /api/donations error:', err?.message || err);
    res.status(500).json({ error: 'Unable to load food listings right now.' });
  }
});

app.post('/api/donations', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const title = cleanString(body.title, 100);
    const description = cleanString(body.description, 600);
    const category = cleanString(body.category, 20);
    const donorName = cleanString(body.donorName, 80) || 'Community Donor';
    const donorType = cleanString(body.donorType, 30);
    const area = cleanString(body.area, 100);
    const pickupLocation = cleanString(body.pickupLocation, 160);
    const pickupWindowLabel = cleanString(body.pickupWindowLabel, 80);
    const pickupWindowEnd = cleanString(body.pickupWindowEnd, 40);
    const freshnessNote = cleanString(body.freshnessNote, 160);
    const preparedAtLabel = cleanString(body.preparedAtLabel, 80);
    const reheatNote = cleanString(body.reheatNote, 160);
    const storageTemp = VALID_STORAGE.has(body.storageTemp) ? body.storageTemp : 'Room temp';
    const bulkRescue = Boolean(body.bulkRescue);
    const unitLabel = cleanString(body.unitLabel, 40) || 'portions';
    const priceType = VALID_PRICE_TYPES.has(body.priceType) ? body.priceType : 'free';
    const rawPrice = Number(body.suggestedPrice ?? 0);
    const suggestedPrice =
      priceType === 'discounted' && Number.isFinite(rawPrice) && rawPrice > 0
        ? Math.min(Math.round(rawPrice * 100) / 100, 5000)
        : 0;
    const totalPortions = Number(body.totalPortions);
    const imageKey = VALID_IMAGE_KEYS.has(body.imageKey)
      ? body.imageKey
      : VALID_IMAGE_KEYS.has(category)
        ? category
        : 'meals';

    const dietaryTags = Array.isArray(body.dietaryTags)
      ? [...new Set(body.dietaryTags.filter((t) => typeof t === 'string' && VALID_DIETARY.has(t)))].slice(0, 6)
      : [];
    const allergens = Array.isArray(body.allergens)
      ? [...new Set(body.allergens.filter((a) => typeof a === 'string' && VALID_ALLERGENS.has(a)))].slice(0, 6)
      : [];

    if (!title || title.length < 3) {
      res.status(400).json({ error: 'Please enter a food title (at least 3 characters).' });
      return;
    }
    if (!description || description.length < 10) {
      res.status(400).json({ error: 'Please add a short description of the fresh food.' });
      return;
    }
    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Please choose a valid food category.' });
      return;
    }
    if (!VALID_DONOR_TYPES.has(donorType)) {
      res.status(400).json({ error: 'Please choose a valid donor type.' });
      return;
    }
    if (!area || !pickupLocation) {
      res.status(400).json({ error: 'Please include both the neighborhood and pickup location.' });
      return;
    }
    if (!Number.isInteger(totalPortions) || totalPortions < 1 || totalPortions > 500) {
      res.status(400).json({ error: 'Total portions must be a whole number between 1 and 500.' });
      return;
    }

    const parsedEnd = pickupWindowEnd ? Date.parse(pickupWindowEnd) : NaN;
    if (!Number.isFinite(parsedEnd) || parsedEnd <= Date.now()) {
      res.status(400).json({ error: 'Pickup deadline must be a future time.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const docData = {
      title,
      description,
      category,
      dietaryTags,
      allergens,
      storageTemp,
      preparedAtLabel: preparedAtLabel || 'Freshly listed today',
      reheatNote,
      bulkRescue: bulkRescue || totalPortions >= 30,
      donorName,
      donorType,
      ownerId: req.user.uid,
      area,
      pickupLocation,
      pickupWindowLabel:
        pickupWindowLabel ||
        `Until ${new Date(parsedEnd).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })}`,
      pickupWindowEnd: new Date(parsedEnd).toISOString(),
      freshnessNote: freshnessNote || 'Bring a reusable bag for pickup',
      unitLabel,
      totalPortions,
      remainingPortions: totalPortions,
      waitlistCount: 0,
      priceType,
      suggestedPrice,
      imageKey,
      status: 'available',
      isSeeded: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (
      typeof body.lat === 'number' &&
      typeof body.lng === 'number' &&
      Number.isFinite(body.lat) &&
      Number.isFinite(body.lng) &&
      Math.abs(body.lat) <= 90 &&
      Math.abs(body.lng) <= 180
    ) {
      docData.lat = body.lat;
      docData.lng = body.lng;
    }

    const ref = await db.collection('donations').add(docData);
    res.status(201).json({ donation: { id: ref.id, ...docData } });
  } catch (err) {
    console.error('POST /api/donations error:', err?.message || err);
    res.status(500).json({ error: 'Could not publish your food donation.' });
  }
});

app.patch('/api/donations/:id', requireAuth, async (req, res) => {
  const donationId = cleanString(req.params.id, 128);
  const nextStatus = cleanString(req.body?.status, 20);
  if (!donationId || !['available', 'closed'].includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid status update.' });
    return;
  }

  try {
    const ref = db.collection('donations').doc(donationId);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { errorStatus: 404, error: 'Donation listing not found.' };
      const data = snap.data();
      if (data.ownerId !== req.user.uid) {
        return { errorStatus: 403, error: 'Only the donor can update this listing.' };
      }
      const resolvedStatus =
        nextStatus === 'available' && data.remainingPortions <= 0 ? 'claimed' : nextStatus;
      const updatedAt = new Date().toISOString();
      tx.update(ref, { status: resolvedStatus, updatedAt });
      return { donation: { id: snap.id, ...data, status: resolvedStatus, updatedAt } };
    });

    if (result.errorStatus) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('PATCH /api/donations/:id error:', err?.message || err);
    res.status(500).json({ error: 'Failed to update listing.' });
  }
});

app.delete('/api/donations/:id', requireAuth, async (req, res) => {
  const donationId = cleanString(req.params.id, 128);
  if (!donationId) {
    res.status(400).json({ error: 'Missing donation ID.' });
    return;
  }
  try {
    const ref = db.collection('donations').doc(donationId);
    const outcome = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { errorStatus: 404, error: 'Donation listing not found.' };
      if (snap.data().ownerId !== req.user.uid) {
        return { errorStatus: 403, error: 'Only the donor can remove this listing.' };
      }
      const activeBookings = await tx.get(
        db
          .collection('bookings')
          .where('donationId', '==', donationId)
          .where('status', '==', 'confirmed')
          .limit(1),
      );
      if (!activeBookings.empty) {
        return {
          errorStatus: 409,
          error: 'This listing has confirmed pickups. Close it or complete/cancel bookings first.',
        };
      }
      tx.delete(ref);
      return { deleted: true, id: donationId };
    });

    if (outcome.errorStatus) {
      res.status(outcome.errorStatus).json({ error: outcome.error });
      return;
    }
    res.json(outcome);
  } catch (err) {
    console.error('DELETE /api/donations/:id error:', err?.message || err);
    res.status(500).json({ error: 'Could not delete this listing.' });
  }
});

app.post('/api/bookings', requireAuth, async (req, res) => {
  const donationId = cleanString(req.body?.donationId, 128);
  const portions = Number(req.body?.portions);
  const note = cleanString(req.body?.note, 300);

  if (!donationId) {
    res.status(400).json({ error: 'Missing donation ID.' });
    return;
  }
  if (!Number.isInteger(portions) || portions < 1 || portions > 50) {
    res.status(400).json({ error: 'Please reserve between 1 and 50 portions at a time.' });
    return;
  }

  try {
    const donationRef = db.collection('donations').doc(donationId);
    const bookingRef = db.collection('bookings').doc();

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(donationRef);
      if (!snap.exists) {
        return { errorStatus: 404, error: 'This food listing is no longer available.' };
      }
      const d = snap.data();
      if (d.status !== 'available') {
        return { errorStatus: 409, error: 'This listing is already fully claimed or closed.' };
      }
      const endMs = Date.parse(d.pickupWindowEnd);
      if (!Number.isFinite(endMs) || endMs <= Date.now()) {
        return { errorStatus: 409, error: 'The pickup window for this listing has ended.' };
      }
      if (d.remainingPortions < portions) {
        return {
          errorStatus: 409,
          error: `Only ${d.remainingPortions} remaining right now. Please choose a smaller quantity.`,
        };
      }

      const nextRemaining = d.remainingPortions - portions;
      const nextStatus = nextRemaining === 0 ? 'claimed' : 'available';
      const nowIso = new Date().toISOString();

      tx.update(donationRef, {
        remainingPortions: nextRemaining,
        status: nextStatus,
        updatedAt: nowIso,
      });

      const booking = {
        donationId: snap.id,
        donationTitle: d.title,
        donationImageKey: d.imageKey,
        unitLabel: d.unitLabel || 'portions',
        donorName: d.donorName,
        donorId: d.ownerId,
        recipientId: req.user.uid,
        recipientName: cleanString(req.user.name, 80) || 'Community Member',
        portions,
        pickupCode: generatePickupCode(),
        pickupWindowLabel: d.pickupWindowLabel,
        pickupLocation: d.pickupLocation,
        holdExpiresAt: computeHoldExpiry(d.pickupWindowEnd),
        note,
        status: 'confirmed',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      tx.set(bookingRef, booking);

      return {
        booking: { id: bookingRef.id, ...booking },
        remainingPortions: nextRemaining,
        donationStatus: nextStatus,
      };
    });

    if (result.errorStatus) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    console.error('POST /api/bookings error:', err?.message || err);
    res.status(500).json({ error: 'Could not complete your reservation. Please try again.' });
  }
});

app.post('/api/bookings/:id/checkin', requireAuth, async (req, res) => {
  const bookingId = cleanString(req.params.id, 128);
  if (!bookingId) {
    res.status(400).json({ error: 'Missing booking ID.' });
    return;
  }
  try {
    const bookingRef = db.collection('bookings').doc(bookingId);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists) return { errorStatus: 404, error: 'Booking not found.' };
      const b = snap.data();
      if (b.recipientId !== req.user.uid) {
        return { errorStatus: 403, error: 'Only the person who booked can check in.' };
      }
      if (b.status !== 'confirmed') {
        return { errorStatus: 409, error: 'This booking is no longer active.' };
      }
      const nowIso = new Date().toISOString();
      tx.update(bookingRef, { checkedInAt: nowIso, updatedAt: nowIso });
      return { booking: { id: snap.id, ...b, checkedInAt: nowIso, updatedAt: nowIso } };
    });

    if (result.errorStatus) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('POST /api/bookings/:id/checkin error:', err?.message || err);
    res.status(500).json({ error: 'Could not confirm your arrival status.' });
  }
});

app.post('/api/bookings/:id/cancel', requireAuth, async (req, res) => {
  const bookingId = cleanString(req.params.id, 128);
  if (!bookingId) {
    res.status(400).json({ error: 'Missing booking ID.' });
    return;
  }

  try {
    const bookingRef = db.collection('bookings').doc(bookingId);
    let freedDonationId = null;
    const result = await db.runTransaction(async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists) return { errorStatus: 404, error: 'Booking not found.' };
      const b = bookingSnap.data();
      if (b.recipientId !== req.user.uid && b.donorId !== req.user.uid) {
        return { errorStatus: 403, error: 'You do not have permission to cancel this booking.' };
      }
      if (b.status !== 'confirmed') {
        return { errorStatus: 409, error: 'Only confirmed bookings can be cancelled.' };
      }

      const donationRef = db.collection('donations').doc(b.donationId);
      const donationSnap = await tx.get(donationRef);
      const nowIso = new Date().toISOString();

      if (donationSnap.exists) {
        const d = donationSnap.data();
        const restored = Math.min(d.totalPortions, d.remainingPortions + b.portions);
        const nextStatus = d.status === 'closed' ? 'closed' : 'available';
        tx.update(donationRef, { remainingPortions: restored, status: nextStatus, updatedAt: nowIso });
        freedDonationId = b.donationId;
      }

      tx.update(bookingRef, { status: 'cancelled', updatedAt: nowIso });
      return { booking: { id: bookingSnap.id, ...b, status: 'cancelled', updatedAt: nowIso } };
    });

    if (result.errorStatus) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    if (freedDonationId) {
      await notifyWaitlistForDonation(freedDonationId);
    }
    res.json(result);
  } catch (err) {
    console.error('POST /api/bookings/:id/cancel error:', err?.message || err);
    res.status(500).json({ error: 'Could not cancel booking.' });
  }
});

app.post('/api/bookings/:id/complete', requireAuth, async (req, res) => {
  const bookingId = cleanString(req.params.id, 128);
  if (!bookingId) {
    res.status(400).json({ error: 'Missing booking ID.' });
    return;
  }

  try {
    const bookingRef = db.collection('bookings').doc(bookingId);
    const result = await db.runTransaction(async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists) return { errorStatus: 404, error: 'Booking not found.' };
      const b = bookingSnap.data();
      if (b.donorId !== req.user.uid) {
        return { errorStatus: 403, error: 'Only the donor can mark a pickup as completed.' };
      }
      if (b.status !== 'confirmed') {
        return { errorStatus: 409, error: 'Only confirmed bookings can be marked picked up.' };
      }
      const nowIso = new Date().toISOString();
      tx.update(bookingRef, { status: 'picked_up', updatedAt: nowIso });
      return { booking: { id: bookingSnap.id, ...b, status: 'picked_up', updatedAt: nowIso } };
    });

    if (result.errorStatus) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('POST /api/bookings/:id/complete error:', err?.message || err);
    res.status(500).json({ error: 'Could not update pickup status.' });
  }
});

// Verify pickup code directly (donor queue fast check)
app.post('/api/bookings/verify-code', requireAuth, async (req, res) => {
  const code = cleanString(req.body?.code, 20).toUpperCase();
  if (!code || !/^HS-[A-Z0-9]{4,8}$/.test(code)) {
    res.status(400).json({ error: 'Enter a valid pickup code (e.g., HS-4K9M2P).' });
    return;
  }
  try {
    const snap = await db
      .collection('bookings')
      .where('donorId', '==', req.user.uid)
      .where('pickupCode', '==', code)
      .limit(1)
      .get();
    if (snap.empty) {
      res.status(404).json({ error: 'No matching pickup found under your listings.' });
      return;
    }
    const bRef = snap.docs[0].ref;
    const result = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(bRef);
      if (!fresh.exists) return { errorStatus: 404, error: 'Booking not found.' };
      const b = fresh.data();
      if (b.donorId !== req.user.uid) return { errorStatus: 403, error: 'Not allowed.' };
      if (b.status !== 'confirmed') {
        return { errorStatus: 409, error: `This code is already marked as ${b.status.replace('_', ' ')}.` };
      }
      const nowIso = new Date().toISOString();
      tx.update(bRef, { status: 'picked_up', updatedAt: nowIso });
      return { booking: { id: fresh.id, ...b, status: 'picked_up', updatedAt: nowIso } };
    });
    if (result.errorStatus) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('POST /api/bookings/verify-code error:', err?.message || err);
    res.status(500).json({ error: 'Could not verify pickup code.' });
  }
});

// Waitlist endpoints
app.post('/api/waitlist', requireAuth, async (req, res) => {
  const donationId = cleanString(req.body?.donationId, 128);
  const rawWanted = req.body?.portionsWanted === undefined ? 1 : Number(req.body.portionsWanted);
  if (!donationId || donationId.includes('/')) {
    res.status(400).json({ error: 'Invalid donation ID.' });
    return;
  }
  if (!Number.isInteger(rawWanted) || rawWanted < 1 || rawWanted > 20) {
    res.status(400).json({ error: 'Portions wanted must be a whole number between 1 and 20.' });
    return;
  }
  const portionsWanted = rawWanted;
  try {
    const dRef = db.collection('donations').doc(donationId);
    const entryId = `${donationId}_${req.user.uid}`.slice(0, 180);
    const wRef = db.collection('waitlist').doc(entryId);

    const result = await db.runTransaction(async (tx) => {
      const dSnap = await tx.get(dRef);
      if (!dSnap.exists) return { errorStatus: 404, error: 'Listing not found.' };
      const existing = await tx.get(wRef);
      const d = dSnap.data();
      const nowIso = new Date().toISOString();
      if (existing.exists && (existing.data().status === 'waiting' || existing.data().status === 'notified')) {
        return { entry: { id: wRef.id, ...existing.data() }, alreadyJoined: true };
      }
      const entry = {
        donationId: dSnap.id,
        donationTitle: d.title,
        donorId: d.ownerId,
        userId: req.user.uid,
        userName: cleanString(req.user.name, 80) || 'Community Member',
        portionsWanted,
        status: 'waiting',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      tx.set(wRef, entry);
      tx.update(dRef, { waitlistCount: FieldValue.increment(1), updatedAt: nowIso });
      return { entry: { id: wRef.id, ...entry } };
    });

    if (result.errorStatus) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    console.error('POST /api/waitlist error:', err?.message || err);
    res.status(500).json({ error: 'Could not join waitlist.' });
  }
});

app.get('/api/my-waitlist', requireAuth, async (req, res) => {
  try {
    const snap = await db
      .collection('waitlist')
      .where('userId', '==', req.user.uid)
      .limit(50)
      .get();
    const entries = snap.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter((e) => e.status !== 'left');
    res.json({ waitlist: entries });
  } catch (err) {
    console.error('GET /api/my-waitlist error:', err?.message || err);
    res.status(500).json({ error: 'Could not load waitlist.' });
  }
});

app.delete('/api/waitlist/:id', requireAuth, async (req, res) => {
  const entryId = cleanString(req.params.id, 180);
  if (!entryId || entryId.includes('/')) {
    res.status(400).json({ error: 'Invalid waitlist ID.' });
    return;
  }
  try {
    const wRef = db.collection('waitlist').doc(entryId);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(wRef);
      if (!snap.exists) return { errorStatus: 404, error: 'Waitlist entry not found.' };
      const w = snap.data();
      if (w.userId !== req.user.uid) return { errorStatus: 403, error: 'Not allowed.' };
      if (w.status === 'left') return { removed: true };
      const nowIso = new Date().toISOString();
      tx.update(wRef, { status: 'left', updatedAt: nowIso });
      const dRef = db.collection('donations').doc(w.donationId);
      const dSnap = await tx.get(dRef);
      if (dSnap.exists && (dSnap.data().waitlistCount || 0) > 0) {
        tx.update(dRef, { waitlistCount: FieldValue.increment(-1), updatedAt: nowIso });
      }
      return { removed: true };
    });
    if (result.errorStatus) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('DELETE /api/waitlist/:id error:', err?.message || err);
    res.status(500).json({ error: 'Could not leave waitlist.' });
  }
});

// Inverted Request Board endpoints
app.get('/api/requests', async (_req, res) => {
  try {
    await ensureSeeded();
    const snap = await db.collection('requests').orderBy('createdAt', 'desc').limit(100).get();
    const requests = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ requests });
  } catch (err) {
    console.error('GET /api/requests error:', err?.message || err);
    res.status(500).json({ error: 'Unable to load community requests.' });
  }
});

app.post('/api/requests', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const title = cleanString(body.title, 100);
    const organizationName = cleanString(body.organizationName, 80);
    const organizationType = cleanString(body.organizationType, 40);
    const area = cleanString(body.area, 100);
    const neededByLabel = cleanString(body.neededByLabel, 80);
    const neededByIso = cleanString(body.neededByIso, 40);
    const notes = cleanString(body.notes, 400);
    const neededPortions = Number(body.neededPortions);
    const dietaryNeeds = Array.isArray(body.dietaryNeeds)
      ? [...new Set(body.dietaryNeeds.filter((t) => typeof t === 'string' && VALID_DIETARY.has(t)))].slice(0, 6)
      : [];

    if (!title || title.length < 4 || !organizationName || !area) {
      res.status(400).json({ error: 'Please enter title, organization name, and neighborhood.' });
      return;
    }
    if (!VALID_ORG_TYPES.has(organizationType)) {
      res.status(400).json({ error: 'Please choose a valid organization type.' });
      return;
    }
    if (!Number.isInteger(neededPortions) || neededPortions < 1 || neededPortions > 500) {
      res.status(400).json({ error: 'Needed portions must be between 1 and 500.' });
      return;
    }
    const parsedEnd = Date.parse(neededByIso);
    if (!Number.isFinite(parsedEnd) || parsedEnd <= Date.now()) {
      res.status(400).json({ error: 'Please select a future deadline.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const docData = {
      title,
      organizationName,
      organizationType,
      ownerId: req.user.uid,
      area,
      dietaryNeeds,
      neededPortions,
      fulfilledPortions: 0,
      neededByLabel: neededByLabel || `By ${new Date(parsedEnd).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`,
      neededByIso: new Date(parsedEnd).toISOString(),
      notes,
      status: 'open',
      isSeeded: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const ref = await db.collection('requests').add(docData);
    res.status(201).json({ request: { id: ref.id, ...docData } });
  } catch (err) {
    console.error('POST /api/requests error:', err?.message || err);
    res.status(500).json({ error: 'Could not publish food request.' });
  }
});

app.post('/api/requests/:id/fulfill', requireAuth, async (req, res) => {
  const requestId = cleanString(req.params.id, 128);
  const portions = Number(req.body?.portions);
  if (!requestId || !Number.isInteger(portions) || portions < 1 || portions > 500) {
    res.status(400).json({ error: 'Enter a valid number of portions to pledge.' });
    return;
  }
  try {
    const ref = db.collection('requests').doc(requestId);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { errorStatus: 404, error: 'Request not found.' };
      const r = snap.data();
      if (r.status !== 'open') return { errorStatus: 409, error: 'This request is already fulfilled or closed.' };
      const nextFulfilled = Math.min(r.neededPortions, r.fulfilledPortions + portions);
      const nextStatus = nextFulfilled >= r.neededPortions ? 'fulfilled' : 'open';
      const nowIso = new Date().toISOString();
      tx.update(ref, { fulfilledPortions: nextFulfilled, status: nextStatus, updatedAt: nowIso });
      return {
        request: { id: snap.id, ...r, fulfilledPortions: nextFulfilled, status: nextStatus, updatedAt: nowIso },
      };
    });
    if (result.errorStatus) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('POST /api/requests/:id/fulfill error:', err?.message || err);
    res.status(500).json({ error: 'Could not pledge portions right now.' });
  }
});

app.get('/api/my-bookings', requireAuth, async (req, res) => {
  try {
    await releaseExpiredHolds();
    const snap = await db
      .collection('bookings')
      .where('recipientId', '==', req.user.uid)
      .limit(100)
      .get();
    const bookings = snap.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    res.json({ bookings });
  } catch (err) {
    console.error('GET /api/my-bookings error:', err?.message || err);
    res.status(500).json({ error: 'Could not load your bookings.' });
  }
});

app.get('/api/incoming-bookings', requireAuth, async (req, res) => {
  try {
    await releaseExpiredHolds();
    const snap = await db
      .collection('bookings')
      .where('donorId', '==', req.user.uid)
      .limit(100)
      .get();
    const bookings = snap.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    res.json({ bookings });
  } catch (err) {
    console.error('GET /api/incoming-bookings error:', err?.message || err);
    res.status(500).json({ error: 'Could not load incoming reservations.' });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir, { maxAge: '1h' }));
app.use('/images', express.static(path.join(__dirname, 'public', 'images'), { maxAge: '7d' }));

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ error: 'Endpoint not found.' });
    return;
  }
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`HarvestShare running at http://localhost:${port}`);
  ensureSeeded().catch(() => {});
});
