import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Thermometer,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { bookPortions, checkInBooking } from '../api';
import { attachLightDismissFallback, IMAGE_MAP, mapsSearchUrl } from '../constants';
import { signInWithGoogle } from '../firebase';
import type { Booking, Donation } from '../types';
import { QrPass } from './QrPass';

interface BookDialogProps {
  donation: Donation | null;
  user: User | null;
  distanceLabel?: string | null;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
  onCheckedIn: (booking: Booking) => void;
  onAuthWarning: (message: string, showBrowserLink: boolean) => void;
}

export function BookDialog({
  donation,
  user,
  distanceLabel,
  onClose,
  onBooked,
  onCheckedIn,
  onAuthWarning,
}: BookDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [portions, setPortions] = useState(1);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<Booking | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (donation) {
      setPortions(1);
      setNote('');
      setError('');
      setConfirmed(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [donation]);

  useEffect(() => {
    return attachLightDismissFallback(dialogRef.current);
  }, []);

  const maxCap = donation?.bulkRescue ? 50 : 20;
  const maxPortions = donation ? Math.min(donation.remainingPortions, maxCap) : 1;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!donation) return;
    setError('');
    setSubmitting(true);

    try {
      let currentUser = user;
      if (!currentUser) {
        const res = await signInWithGoogle();
        if (!res.user) {
          const msg = res.errorMessage || 'Please sign in with Google to reserve food.';
          setError(msg);
          if (res.needsExternalBrowser) {
            onAuthWarning(msg, true);
          }
          setSubmitting(false);
          return;
        }
        currentUser = res.user;
      }

      const result = await bookPortions(donation.id, portions, note.trim());
      setConfirmed(result.booking);
      onBooked(result.booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reserve portions right now.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickCheckIn() {
    if (!confirmed) return;
    setCheckingIn(true);
    try {
      const updated = await checkInBooking(confirmed.id);
      setConfirmed(updated);
      onCheckedIn(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check in right now.');
    } finally {
      setCheckingIn(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="book-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="dialog-header">
        <h1 id="book-dialog-title" className="dialog-title">
          {confirmed ? 'Your QR Pickup Pass' : 'Reserve remaining food'}
        </h1>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close reservation dialog"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="dialog-body">
        {donation && !confirmed && (
          <form onSubmit={handleSubmit} className="form-stack">
            <div className="dialog-preview">
              <img src={IMAGE_MAP[donation.imageKey]} alt={donation.title} />
              <div>
                <h2>{donation.title}</h2>
                <p>
                  {donation.donorName} · {donation.area}
                  {distanceLabel ? ` (${distanceLabel})` : ''}
                </p>
                <p>
                  <strong>
                    {donation.remainingPortions} of {donation.totalPortions} {donation.unitLabel} left
                  </strong>
                </p>
              </div>
            </div>

            <div className="safety-card">
              <div className="safety-card-head">
                <Thermometer size={15} aria-hidden="true" />
                <strong>Food safety &amp; handling</strong>
                <span className="safety-temp-pill">{donation.storageTemp || 'Room temp'}</span>
              </div>
              <div className="safety-grid">
                <div>
                  <span>Prepared:</span> {donation.preparedAtLabel || donation.freshnessNote || 'Listed fresh today'}
                </div>
                {donation.reheatNote && (
                  <div>
                    <span>Storage / Reheat:</span> {donation.reheatNote}
                  </div>
                )}
                {donation.allergens && donation.allergens.length > 0 ? (
                  <div className="allergen-warn">
                    <AlertTriangle size={14} aria-hidden="true" />
                    Contains: {donation.allergens.join(', ')}
                  </div>
                ) : (
                  <div style={{ color: 'var(--success)' }}>No common allergens flagged</div>
                )}
              </div>
            </div>

            <div className="confirm-meta" style={{ marginBlockEnd: 0 }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Clock size={16} aria-hidden="true" />
                <span>{donation.pickupWindowLabel}</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
                  <MapPin size={16} aria-hidden="true" />
                  {donation.pickupLocation}
                </span>
                <a
                  href={mapsSearchUrl(donation.pickupLocation, donation.area, donation.lat, donation.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-map-link"
                >
                  Directions <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="field">
              <label htmlFor="booking-portions">
                How many {donation.unitLabel} do you need?
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div className="stepper" role="group" aria-label="Portions selector">
                  <button
                    type="button"
                    aria-label="Decrease portions"
                    disabled={portions <= 1}
                    onClick={() => setPortions((p) => Math.max(1, p - 1))}
                  >
                    <Minus size={16} aria-hidden="true" />
                  </button>
                  <input
                    id="booking-portions"
                    type="number"
                    className="visually-hidden"
                    min={1}
                    max={maxPortions}
                    value={portions}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isInteger(n) && n >= 1 && n <= maxPortions) setPortions(n);
                    }}
                  />
                  <span className="stepper-val" aria-live="polite">
                    {portions}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase portions"
                    disabled={portions >= maxPortions}
                    onClick={() => setPortions((p) => Math.min(maxPortions, p + 1))}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </div>

                {maxPortions > 1 && maxPortions <= 20 && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setPortions(maxPortions)}
                  >
                    Take remaining ({maxPortions})
                  </button>
                )}
              </div>
              <span className="field-hint">
                {donation.priceType === 'free'
                  ? 'Free donation · Tap "I’m on my way" after booking to prevent auto-release.'
                  : `Nominal share: ₹${donation.suggestedPrice * portions} at pickup · Tap "I’m on my way" to lock your hold.`}
              </span>
            </div>

            <div className="field">
              <label htmlFor="booking-note">Pickup note (optional)</label>
              <textarea
                id="booking-note"
                maxLength={300}
                placeholder="e.g., Arriving around 6:15 PM, picking up for 2 families."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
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
                {submitting
                  ? 'Confirming…'
                  : user
                    ? `Confirm ${portions} ${donation.unitLabel}`
                    : 'Sign in & confirm'}
              </button>
            </div>
          </form>
        )}

        {confirmed && (
          <div className="confirm-card">
            <div className="confirm-icon" aria-hidden="true">
              <Check size={28} strokeWidth={2.5} />
            </div>
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              Reserved <strong>{confirmed.portions}</strong> {confirmed.unitLabel || 'portions'} from{' '}
              <strong>{confirmed.donorName}</strong>.
            </p>

            <QrPass
              bookingId={confirmed.id}
              pickupCode={confirmed.pickupCode}
              title={confirmed.donationTitle}
            />

            <div className="pickup-code-box">
              <span className="pickup-code-label">Backup pickup code</span>
              <span className="pickup-code-value">{confirmed.pickupCode}</span>
            </div>

            <div className="confirm-meta">
              <div>
                <strong>Location:</strong> {confirmed.pickupLocation}
              </div>
              <div>
                <strong>Window:</strong> {confirmed.pickupWindowLabel}
              </div>
              {confirmed.holdExpiresAt && !confirmed.checkedInAt && (
                <div style={{ color: 'var(--accent)' }}>
                  <strong>Auto-release hold:</strong> Confirm “I’m on my way” before{' '}
                  {new Date(confirmed.holdExpiresAt).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}{' '}
                  so portions stay locked for you.
                </div>
              )}
              {confirmed.checkedInAt && (
                <div style={{ color: 'var(--success)', fontWeight: 600 }}>
                  Hold locked — donor knows you’re on the way!
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              {!confirmed.checkedInAt && (
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  disabled={checkingIn}
                  onClick={handleQuickCheckIn}
                >
                  <Navigation size={16} aria-hidden="true" />
                  {checkingIn ? 'Updating…' : "I'm on my way"}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => dialogRef.current?.close()}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
