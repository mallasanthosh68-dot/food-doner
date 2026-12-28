import React, { useEffect, useRef, useState } from 'react';
import { LocateFixed, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { createDonation } from '../api';
import {
  ALLERGEN_OPTIONS,
  attachLightDismissFallback,
  DIETARY_OPTIONS,
  DONOR_TYPES,
  IMAGE_MAP,
  STORAGE_TEMPS,
} from '../constants';
import { signInWithGoogle } from '../firebase';
import type {
  Allergen,
  DietaryTag,
  Donation,
  DonorType,
  FoodCategory,
  ImageKey,
  StorageTemp,
} from '../types';

interface DonateDialogProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onCreated: (donation: Donation) => void;
  onAuthWarning: (message: string, showBrowserLink: boolean) => void;
}

const PHOTO_CHOICES: { key: ImageKey; label: string }[] = [
  { key: 'meals', label: 'Cooked meals' },
  { key: 'bakery', label: 'Bakery' },
  { key: 'produce', label: 'Produce' },
  { key: 'fruit', label: 'Fruit' },
  { key: 'cafe', label: 'Cafe boxes' },
];

function defaultDeadlineValue(): string {
  const d = new Date(Date.now() + 4 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function DonateDialog({
  open,
  user,
  onClose,
  onCreated,
  onAuthWarning,
}: DonateDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [bulkRescue, setBulkRescue] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<FoodCategory>('meals');
  const [imageKey, setImageKey] = useState<ImageKey>('meals');
  const [donorName, setDonorName] = useState('');
  const [donorType, setDonorType] = useState<DonorType>('Restaurant');
  const [area, setArea] = useState('');
  const [pickupLocation, setPickupLocation] = useState('');
  const [pickupDeadline, setPickupDeadline] = useState(defaultDeadlineValue);
  const [preparedAtLabel, setPreparedAtLabel] = useState('');
  const [storageTemp, setStorageTemp] = useState<StorageTemp>('Hot');
  const [reheatNote, setReheatNote] = useState('');
  const [freshnessNote, setFreshnessNote] = useState('');
  const [unitLabel, setUnitLabel] = useState('meal boxes');
  const [totalPortions, setTotalPortions] = useState(8);
  const [priceType, setPriceType] = useState<'free' | 'discounted'>('free');
  const [suggestedPrice, setSuggestedPrice] = useState(40);
  const [dietaryTags, setDietaryTags] = useState<DietaryTag[]>(['Vegetarian']);
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setError('');
      setPickupDeadline(defaultDeadlineValue());
      if (user?.displayName && !donorName) {
        setDonorName(user.displayName);
      }
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, user, donorName]);

  useEffect(() => {
    return attachLightDismissFallback(dialogRef.current);
  }, []);

  function toggleDietary(tag: DietaryTag) {
    setDietaryTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  function toggleAllergen(item: Allergen) {
    setAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item],
    );
  }

  function attachGps() {
    if (!navigator.geolocation) {
      setGpsStatus('Location not supported by this browser.');
      return;
    }
    setGpsStatus('Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setGpsStatus('Exact pickup pin attached.');
      },
      () => setGpsStatus('Could not access location — pickup address will still be used.'),
      { enableHighAccuracy: false, timeout: 6000 },
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const parsedEnd = Date.parse(pickupDeadline);
    if (!Number.isFinite(parsedEnd) || parsedEnd <= Date.now()) {
      setError('Please pick a future pickup deadline time.');
      return;
    }

    setSubmitting(true);
    try {
      let currentUser = user;
      if (!currentUser) {
        const res = await signInWithGoogle();
        if (!res.user) {
          const msg = res.errorMessage || 'Please sign in with Google to publish a donation.';
          setError(msg);
          if (res.needsExternalBrowser) onAuthWarning(msg, true);
          setSubmitting(false);
          return;
        }
        currentUser = res.user;
      }

      const endDate = new Date(parsedEnd);
      const isToday = endDate.toDateString() === new Date().toDateString();
      const timeStr = endDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      const pickupWindowLabel = isToday
        ? `Today, until ${timeStr}`
        : `${endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, until ${timeStr}`;

      const created = await createDonation({
        title: title.trim(),
        description: description.trim(),
        category,
        dietaryTags,
        allergens,
        storageTemp,
        preparedAtLabel: preparedAtLabel.trim() || 'Freshly listed today',
        reheatNote: reheatNote.trim(),
        bulkRescue,
        donorName: donorName.trim() || currentUser.displayName || 'Community Donor',
        donorType,
        area: area.trim(),
        pickupLocation: pickupLocation.trim(),
        lat: coords?.lat,
        lng: coords?.lng,
        pickupWindowLabel,
        pickupWindowEnd: endDate.toISOString(),
        freshnessNote: freshnessNote.trim(),
        unitLabel: unitLabel.trim() || 'portions',
        totalPortions: Number(totalPortions),
        priceType,
        suggestedPrice: priceType === 'discounted' ? Number(suggestedPrice) : 0,
        imageKey,
      });

      onCreated(created);
      setTitle('');
      setDescription('');
      setArea('');
      setPickupLocation('');
      setFreshnessNote('');
      setPreparedAtLabel('');
      setReheatNote('');
      setAllergens([]);
      setCoords(null);
      setGpsStatus('');
      setTotalPortions(bulkRescue ? 50 : 8);
      dialogRef.current?.close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish donation.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="dialog-wide"
      aria-labelledby="donate-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="dialog-header">
        <h1 id="donate-dialog-title" className="dialog-title">
          Donate surplus fresh food
        </h1>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close donation dialog"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="dialog-body">
        <form onSubmit={handleSubmit} className="form-stack">
          <div className="mode-toggle" role="group" aria-label="Donation scale">
            <button
              type="button"
              className="filter-chip"
              aria-pressed={!bulkRescue}
              onClick={() => {
                setBulkRescue(false);
                if (totalPortions >= 30) setTotalPortions(8);
              }}
            >
              Standard listing
            </button>
            <button
              type="button"
              className="filter-chip"
              aria-pressed={bulkRescue}
              onClick={() => {
                setBulkRescue(true);
                setDonorType('Event Caterer');
                if (totalPortions < 30) setTotalPortions(50);
              }}
            >
              Event / Bulk rescue (30–500 meals)
            </button>
          </div>

          <div className="field">
            <label htmlFor="donate-title">Food title *</label>
            <input
              id="donate-title"
              type="text"
              required
              minLength={3}
              maxLength={100}
              placeholder={bulkRescue ? 'e.g., Sealed Wedding Veg Pulao & Dal Trays' : 'e.g., Freshly Baked Whole-Wheat Bread & Rolls'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="donate-desc">What’s included *</label>
            <textarea
              id="donate-desc"
              required
              minLength={10}
              maxLength={600}
              placeholder="Describe the dishes, packaging, and pickup readiness."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="donate-category">Food category *</label>
              <select
                id="donate-category"
                value={category}
                onChange={(e) => {
                  const val = e.target.value as FoodCategory;
                  setCategory(val);
                  setImageKey(val);
                }}
              >
                <option value="meals">Cooked meals</option>
                <option value="bakery">Bakery</option>
                <option value="produce">Produce</option>
                <option value="fruit">Orchard fruit</option>
                <option value="cafe">Cafe boxes</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="donate-donor-type">Donor type *</label>
              <select
                id="donate-donor-type"
                value={donorType}
                onChange={(e) => setDonorType(e.target.value as DonorType)}
              >
                {DONOR_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="fieldset-clean">
            <legend className="field-legend">Choose a listing photo</legend>
            <div className="image-picker" style={{ marginBlockStart: '0.45rem' }}>
              {PHOTO_CHOICES.map((choice) => (
                <button
                  key={choice.key}
                  type="button"
                  className="image-choice"
                  aria-label={choice.label}
                  aria-pressed={imageKey === choice.key}
                  onClick={() => setImageKey(choice.key)}
                >
                  <img src={IMAGE_MAP[choice.key]} alt={choice.label} />
                </button>
              ))}
            </div>
          </fieldset>

          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="donate-portions">Available portions *</label>
              <input
                id="donate-portions"
                type="number"
                required
                min={1}
                max={500}
                value={totalPortions}
                onChange={(e) => setTotalPortions(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label htmlFor="donate-unit">Portion unit</label>
              <input
                id="donate-unit"
                type="text"
                maxLength={40}
                placeholder="meal boxes, trays, loaves"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
              />
            </div>
          </div>

          <div className="safety-card">
            <strong style={{ fontSize: '0.88rem' }}>Food Safety &amp; Shelf-Life Stamp</strong>
            <div className="form-row form-row-2" style={{ marginBlockStart: '0.65rem' }}>
              <div className="field">
                <label htmlFor="donate-temp">Storage temperature</label>
                <select
                  id="donate-temp"
                  value={storageTemp}
                  onChange={(e) => setStorageTemp(e.target.value as StorageTemp)}
                >
                  {STORAGE_TEMPS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="donate-prepared">Prepared / harvested at</label>
                <input
                  id="donate-prepared"
                  type="text"
                  maxLength={80}
                  placeholder="e.g., Cooked today at 12:30 PM"
                  value={preparedAtLabel}
                  onChange={(e) => setPreparedAtLabel(e.target.value)}
                />
              </div>
            </div>
            <div className="field" style={{ marginBlockStart: '0.65rem' }}>
              <label htmlFor="donate-reheat">Reheating / handling tip</label>
              <input
                id="donate-reheat"
                type="text"
                maxLength={160}
                placeholder="e.g., Reheat above 74°C or refrigerate within 2 hours"
                value={reheatNote}
                onChange={(e) => setReheatNote(e.target.value)}
              />
            </div>
            <fieldset className="fieldset-clean" style={{ marginBlockStart: '0.65rem' }}>
              <legend className="field-legend">Contains allergens</legend>
              <div className="checkbox-grid">
                {ALLERGEN_OPTIONS.map((a) => (
                  <label key={a} className="checkbox-pill">
                    <input
                      type="checkbox"
                      checked={allergens.includes(a)}
                      onChange={() => toggleAllergen(a)}
                    />
                    {a}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="donate-donor-name">Kitchen or donor name *</label>
              <input
                id="donate-donor-name"
                type="text"
                required
                maxLength={80}
                placeholder="e.g., Corner Hearth Bakery"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="donate-area">Neighborhood *</label>
              <input
                id="donate-area"
                type="text"
                required
                maxLength={100}
                placeholder="e.g., Indiranagar"
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="donate-location">Pickup counter / landmark *</label>
              <input
                id="donate-location"
                type="text"
                required
                maxLength={160}
                placeholder="e.g., Service gate, 12th Main Road"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="donate-deadline">Pickup deadline *</label>
              <input
                id="donate-deadline"
                type="datetime-local"
                required
                value={pickupDeadline}
                onChange={(e) => setPickupDeadline(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={attachGps}>
              <LocateFixed size={15} aria-hidden="true" />
              Attach GPS pin (optional)
            </button>
            {gpsStatus && <span className="field-hint">{gpsStatus}</span>}
          </div>

          <fieldset className="fieldset-clean">
            <legend className="field-legend">Dietary tags</legend>
            <div className="checkbox-grid">
              {DIETARY_OPTIONS.map((tag) => (
                <label key={tag} className="checkbox-pill">
                  <input
                    type="checkbox"
                    checked={dietaryTags.includes(tag)}
                    onChange={() => toggleDietary(tag)}
                  />
                  {tag}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="form-row form-row-2">
            <fieldset className="fieldset-clean">
              <legend className="field-legend">Listing type</legend>
              <div className="checkbox-grid">
                <label className="checkbox-pill">
                  <input
                    type="radio"
                    name="priceType"
                    value="free"
                    checked={priceType === 'free'}
                    onChange={() => setPriceType('free')}
                  />
                  Free donation
                </label>
                <label className="checkbox-pill">
                  <input
                    type="radio"
                    name="priceType"
                    value="discounted"
                    checked={priceType === 'discounted'}
                    onChange={() => setPriceType('discounted')}
                  />
                  Nominal cost
                </label>
              </div>
            </fieldset>

            {priceType === 'discounted' && (
              <div className="field">
                <label htmlFor="donate-price">Cost per portion (₹)</label>
                <input
                  id="donate-price"
                  type="number"
                  min={1}
                  max={5000}
                  value={suggestedPrice}
                  onChange={(e) => setSuggestedPrice(Number(e.target.value))}
                />
              </div>
            )}
          </div>

          {error && (
            <div className="error-alert" role="alert">
              {error}
            </div>
          )}

          <div className="dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => dialogRef.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Publishing…' : user ? 'Publish donation' : 'Sign in & publish'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
