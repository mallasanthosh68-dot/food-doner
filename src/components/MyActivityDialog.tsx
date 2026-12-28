import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bell,
  CheckCircle2,
  Navigation,
  QrCode,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  cancelBooking,
  checkInBooking,
  completeBooking,
  deleteDonation,
  leaveWaitlist,
  updateDonationStatus,
  verifyPickupCode,
} from '../api';
import {
  attachLightDismissFallback,
  downloadImpactCertificate,
  IMAGE_MAP,
} from '../constants';
import type { Booking, Donation, WaitlistEntry } from '../types';
import { QrPass } from './QrPass';

interface MyActivityDialogProps {
  open: boolean;
  user: User | null;
  myBookings: Booking[];
  incomingBookings: Booking[];
  myDonations: Donation[];
  myWaitlist: WaitlistEntry[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onOpenBookingForDonation: (donationId: string) => void;
  onToast: (message: string) => void;
}

type TabKey = 'bookings' | 'waitlist' | 'donations' | 'pickups';

export function MyActivityDialog({
  open,
  user,
  myBookings,
  incomingBookings,
  myDonations,
  myWaitlist,
  onClose,
  onRefresh,
  onSignIn,
  onOpenBookingForDonation,
  onToast,
}: MyActivityDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<TabKey>('bookings');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [expandedQrId, setExpandedQrId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setError('');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    return attachLightDismissFallback(dialogRef.current);
  }, []);

  async function runAction(id: string, fn: () => Promise<void>, successMsg: string) {
    setBusyId(id);
    setError('');
    try {
      await fn();
      await onRefresh();
      onToast(successMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed. Please try again.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = verifyCode.trim().toUpperCase();
    if (!cleaned) return;
    await runAction(
      'verify-code',
      async () => {
        await verifyPickupCode(cleaned);
        setVerifyCode('');
      },
      `Code ${cleaned} verified and marked picked up!`,
    );
  }

  const totalRescuedByMe = myDonations.reduce(
    (sum, d) => sum + Math.max(0, d.totalPortions - d.remainingPortions),
    0,
  );
  const notifiedCount = myWaitlist.filter((w) => w.status === 'notified').length;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="dialog-wide"
      aria-labelledby="activity-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="dialog-header">
        <h1 id="activity-dialog-title" className="dialog-title">
          My pickups, waitlist &amp; impact
        </h1>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close activity dialog"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="dialog-body">
        {!user ? (
          <div className="empty-state">
            <h3>Sign in to see your pickups</h3>
            <p>
              Access QR pickup passes, check in when you’re on the way, track waitlist openings, and download your impact certificate.
            </p>
            <button type="button" className="btn btn-primary" onClick={onSignIn}>
              Sign in with Google
            </button>
          </div>
        ) : (
          <>
            <div className="tabs-bar" role="tablist" aria-label="Activity sections">
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={tab === 'bookings'}
                onClick={() => setTab('bookings')}
              >
                Bookings ({myBookings.length})
              </button>
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={tab === 'waitlist'}
                onClick={() => setTab('waitlist')}
              >
                Waitlist ({myWaitlist.length}){notifiedCount > 0 ? ' •' : ''}
              </button>
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={tab === 'donations'}
                onClick={() => setTab('donations')}
              >
                Donations ({myDonations.length})
              </button>
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={tab === 'pickups'}
                onClick={() => setTab('pickups')}
              >
                Verify pickups ({incomingBookings.length})
              </button>
            </div>

            {error && (
              <div className="error-alert" role="alert" style={{ marginBlockEnd: '1rem' }}>
                {error}
              </div>
            )}

            {tab === 'bookings' && (
              <div className="activity-list">
                {myBookings.length === 0 ? (
                  <p className="field-hint">
                    You haven’t reserved any fresh food yet. Browse available listings to claim a QR pickup pass.
                  </p>
                ) : (
                  myBookings.map((b) => (
                    <div key={b.id} className="activity-item">
                      <div className="activity-top">
                        <img
                          src={IMAGE_MAP[b.donationImageKey]}
                          alt={b.donationTitle}
                          className="activity-thumb"
                        />
                        <div className="activity-info">
                          <h3>{b.donationTitle}</h3>
                          <p>
                            {b.portions} {b.unitLabel || 'portions'} · {b.donorName}
                          </p>
                          <p>
                            {b.pickupWindowLabel} · {b.pickupLocation}
                          </p>
                          {b.status === 'confirmed' && !b.checkedInAt && b.holdExpiresAt && (
                            <p style={{ color: 'var(--accent)', fontWeight: 600 }}>
                              Auto-releases at{' '}
                              {new Date(b.holdExpiresAt).toLocaleTimeString('en-US', {
                                hour: 'numeric',
                                minute: '2-digit',
                              })}{' '}
                              unless you tap “On my way”
                            </p>
                          )}
                          {b.status === 'confirmed' && b.checkedInAt && (
                            <p style={{ color: 'var(--success)', fontWeight: 600 }}>
                              Hold locked — donor knows you’re arriving
                            </p>
                          )}
                        </div>
                        <span className={`status-pill status-${b.status}`}>
                          {b.status.replace('_', ' ')}
                        </span>
                      </div>

                      {expandedQrId === b.id && b.status === 'confirmed' && (
                        <div style={{ display: 'flex', justifyContent: 'center', paddingBlock: '0.5rem' }}>
                          <QrPass
                            bookingId={b.id}
                            pickupCode={b.pickupCode}
                            title={b.donationTitle}
                          />
                        </div>
                      )}

                      <div className="activity-actions">
                        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className="code-chip">{b.pickupCode}</span>
                          {b.status === 'confirmed' && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                setExpandedQrId((prev) => (prev === b.id ? null : b.id))
                              }
                            >
                              <QrCode size={14} aria-hidden="true" />
                              {expandedQrId === b.id ? 'Hide QR' : 'QR pass'}
                            </button>
                          )}
                        </div>

                        {b.status === 'confirmed' && (
                          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                            {!b.checkedInAt && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={busyId === b.id}
                                onClick={() =>
                                  runAction(
                                    b.id,
                                    async () => {
                                      await checkInBooking(b.id);
                                    },
                                    'Checked in! Your portions are locked.',
                                  )
                                }
                              >
                                <Navigation size={14} aria-hidden="true" />
                                On my way
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              disabled={busyId === b.id}
                              onClick={() =>
                                runAction(
                                  b.id,
                                  async () => {
                                    await cancelBooking(b.id);
                                  },
                                  'Booking cancelled and waitlist notified.',
                                )
                              }
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'waitlist' && (
              <div className="activity-list">
                {myWaitlist.length === 0 ? (
                  <p className="field-hint">
                    When a popular listing hits 0 left, join its waitlist to jump back in if someone cancels or misses check-in.
                  </p>
                ) : (
                  myWaitlist.map((w) => (
                    <div key={w.id} className="activity-item">
                      <div className="activity-top">
                        <div className="activity-info">
                          <h3>{w.donationTitle}</h3>
                          <p>Requested {w.portionsWanted} portion(s)</p>
                        </div>
                        <span
                          className={`status-pill ${
                            w.status === 'notified' ? 'status-available' : 'status-claimed'
                          }`}
                        >
                          {w.status === 'notified' ? 'Spot opened!' : 'Waiting'}
                        </span>
                      </div>
                      <div className="activity-actions">
                        {w.status === 'notified' ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              dialogRef.current?.close();
                              onOpenBookingForDonation(w.donationId);
                            }}
                          >
                            <Bell size={14} aria-hidden="true" />
                            Book now
                          </button>
                        ) : (
                          <span className="field-hint">Watching for cancellations</span>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          disabled={busyId === w.id}
                          onClick={() =>
                            runAction(
                              w.id,
                              async () => {
                                await leaveWaitlist(w.id);
                              },
                              'Removed from waitlist.',
                            )
                          }
                        >
                          Leave
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'donations' && (
              <div className="activity-list">
                {myDonations.length > 0 && (
                  <div className="impact-summary-bar">
                    <div>
                      <strong>{totalRescuedByMe} portions rescued</strong>
                      <span>
                        ~{(totalRescuedByMe * 0.45).toFixed(1)} kg saved · ~
                        {(totalRescuedByMe * 0.45 * 2.5).toFixed(1)} kg CO₂e avoided
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        downloadImpactCertificate({
                          donorName: user.displayName || 'Community Donor',
                          mealsRescued: totalRescuedByMe,
                          listingsCount: myDonations.length,
                        })
                      }
                    >
                      <Award size={15} aria-hidden="true" />
                      Download certificate
                    </button>
                  </div>
                )}

                {myDonations.length === 0 ? (
                  <p className="field-hint">
                    Post a standard or bulk event donation to track pickups and download a verified Impact Certificate.
                  </p>
                ) : (
                  myDonations.map((d) => (
                    <div key={d.id} className="activity-item">
                      <div className="activity-top">
                        <img
                          src={IMAGE_MAP[d.imageKey]}
                          alt={d.title}
                          className="activity-thumb"
                        />
                        <div className="activity-info">
                          <h3>{d.title}</h3>
                          <p>
                            {d.remainingPortions} of {d.totalPortions} {d.unitLabel} left · {d.area}
                          </p>
                          {(d.waitlistCount || 0) > 0 && (
                            <p style={{ color: 'var(--primary)', fontWeight: 600 }}>
                              {d.waitlistCount} waiting on waitlist
                            </p>
                          )}
                        </div>
                        <span className={`status-pill status-${d.status}`}>{d.status}</span>
                      </div>
                      <div className="activity-actions">
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {d.status !== 'closed' ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={busyId === d.id}
                              onClick={() =>
                                runAction(
                                  d.id,
                                  async () => {
                                    await updateDonationStatus(d.id, 'closed');
                                  },
                                  'Listing closed.',
                                )
                              }
                            >
                              Close listing
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={busyId === d.id || d.remainingPortions === 0}
                              onClick={() =>
                                runAction(
                                  d.id,
                                  async () => {
                                    await updateDonationStatus(d.id, 'available');
                                  },
                                  'Listing reopened.',
                                )
                              }
                            >
                              Reopen
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          disabled={busyId === d.id}
                          onClick={() =>
                            runAction(
                              d.id,
                              async () => {
                                await deleteDonation(d.id);
                              },
                              'Donation listing deleted.',
                            )
                          }
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'pickups' && (
              <div className="activity-list">
                <form className="verify-bar" onSubmit={handleVerifyCode}>
                  <div className="field" style={{ flex: '1 1 200px' }}>
                    <label htmlFor="verify-code-input" className="visually-hidden">
                      Pickup code
                    </label>
                    <input
                      id="verify-code-input"
                      type="text"
                      placeholder="Enter pickup code (HS-XXXXXX)"
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value.toUpperCase())}
                      style={{ fontFamily: 'ui-monospace, monospace', letterSpacing: '0.06em' }}
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={busyId === 'verify-code'}
                  >
                    Verify &amp; complete
                  </button>
                </form>

                {incomingBookings.length === 0 ? (
                  <p className="field-hint">
                    Reservations for your posted donations will appear here for fast handoff verification.
                  </p>
                ) : (
                  incomingBookings.map((b) => (
                    <div key={b.id} className="activity-item">
                      <div className="activity-top">
                        <img
                          src={IMAGE_MAP[b.donationImageKey]}
                          alt={b.donationTitle}
                          className="activity-thumb"
                        />
                        <div className="activity-info">
                          <h3>{b.donationTitle}</h3>
                          <p>
                            Booked by <strong>{b.recipientName}</strong> · {b.portions}{' '}
                            {b.unitLabel || 'portions'}
                          </p>
                          {b.checkedInAt && b.status === 'confirmed' && (
                            <p style={{ color: 'var(--success)', fontWeight: 600 }}>
                              Recipient checked in: on the way!
                            </p>
                          )}
                          {b.note && <p>Note: “{b.note}”</p>}
                        </div>
                        <span className={`status-pill status-${b.status}`}>
                          {b.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="activity-actions">
                        <span className="code-chip">{b.pickupCode}</span>
                        {b.status === 'confirmed' && (
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === b.id}
                              onClick={() =>
                                runAction(
                                  b.id,
                                  async () => {
                                    await completeBooking(b.id);
                                  },
                                  'Marked as picked up!',
                                )
                              }
                            >
                              <CheckCircle2 size={15} aria-hidden="true" />
                              Mark picked up
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              disabled={busyId === b.id}
                              onClick={() =>
                                runAction(
                                  b.id,
                                  async () => {
                                    await cancelBooking(b.id);
                                  },
                                  'Booking released and waitlist notified.',
                                )
                              }
                            >
                              Release
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
