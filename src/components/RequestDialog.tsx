import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { createRequest } from '../api';
import { attachLightDismissFallback, DIETARY_OPTIONS, ORG_TYPES } from '../constants';
import { signInWithGoogle } from '../firebase';
import type { DietaryTag, FoodRequest, OrgType } from '../types';

interface RequestDialogProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onCreated: (req: FoodRequest) => void;
  onAuthWarning: (message: string, showBrowserLink: boolean) => void;
}

function defaultNeededBy(): string {
  const d = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function RequestDialog({
  open,
  user,
  onClose,
  onCreated,
  onAuthWarning,
}: RequestDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationType, setOrganizationType] = useState<OrgType>('Shelter');
  const [area, setArea] = useState('');
  const [neededPortions, setNeededPortions] = useState(25);
  const [neededBy, setNeededBy] = useState(defaultNeededBy);
  const [dietaryNeeds, setDietaryNeeds] = useState<DietaryTag[]>(['Vegetarian']);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setError('');
      setNeededBy(defaultNeededBy());
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    return attachLightDismissFallback(dialogRef.current);
  }, []);

  function toggleDietary(tag: DietaryTag) {
    setDietaryNeeds((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const parsedEnd = Date.parse(neededBy);
    if (!Number.isFinite(parsedEnd) || parsedEnd <= Date.now()) {
      setError('Please pick a future needed-by time.');
      return;
    }

    setSubmitting(true);
    try {
      let currentUser = user;
      if (!currentUser) {
        const res = await signInWithGoogle();
        if (!res.user) {
          const msg = res.errorMessage || 'Please sign in with Google to post a request.';
          setError(msg);
          if (res.needsExternalBrowser) onAuthWarning(msg, true);
          setSubmitting(false);
          return;
        }
        currentUser = res.user;
      }

      const d = new Date(parsedEnd);
      const isToday = d.toDateString() === new Date().toDateString();
      const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      const neededByLabel = isToday
        ? `Today, by ${timeStr}`
        : `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, by ${timeStr}`;

      const created = await createRequest({
        title: title.trim(),
        organizationName: organizationName.trim(),
        organizationType,
        area: area.trim(),
        dietaryNeeds,
        neededPortions: Number(neededPortions),
        neededByLabel,
        neededByIso: d.toISOString(),
        notes: notes.trim(),
      });
      onCreated(created);
      setTitle('');
      setOrganizationName('');
      setArea('');
      setNotes('');
      dialogRef.current?.close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post food request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="request-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="dialog-header">
        <h1 id="request-dialog-title" className="dialog-title">
          Post a food request
        </h1>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close request dialog"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="dialog-body">
        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field">
            <label htmlFor="req-title">What food is needed? *</label>
            <input
              id="req-title"
              type="text"
              required
              minLength={4}
              maxLength={100}
              placeholder="e.g., Vegetarian dinners for 30 shelter guests"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="req-org">Organization or group *</label>
              <input
                id="req-org"
                type="text"
                required
                maxLength={80}
                placeholder="e.g., Asha Night Shelter"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="req-type">Group type *</label>
              <select
                id="req-type"
                value={organizationType}
                onChange={(e) => setOrganizationType(e.target.value as OrgType)}
              >
                {ORG_TYPES.map((ot) => (
                  <option key={ot} value={ot}>
                    {ot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="req-portions">Portions needed *</label>
              <input
                id="req-portions"
                type="number"
                required
                min={1}
                max={500}
                value={neededPortions}
                onChange={(e) => setNeededPortions(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label htmlFor="req-area">Neighborhood *</label>
              <input
                id="req-area"
                type="text"
                required
                maxLength={100}
                placeholder="e.g., Shivajinagar"
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="req-by">Needed by *</label>
            <input
              id="req-by"
              type="datetime-local"
              required
              value={neededBy}
              onChange={(e) => setNeededBy(e.target.value)}
            />
          </div>

          <fieldset className="fieldset-clean">
            <legend className="field-legend">Dietary preferences</legend>
            <div className="checkbox-grid">
              {DIETARY_OPTIONS.map((tag) => (
                <label key={tag} className="checkbox-pill">
                  <input
                    type="checkbox"
                    checked={dietaryNeeds.includes(tag)}
                    onChange={() => toggleDietary(tag)}
                  />
                  {tag}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="req-notes">Pickup capacity &amp; notes</label>
            <textarea
              id="req-notes"
              maxLength={400}
              placeholder="e.g., Volunteers can collect within 3 km; sealed trays preferred."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
              {submitting ? 'Posting…' : user ? 'Post request' : 'Sign in & post'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
