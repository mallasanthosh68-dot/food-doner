import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Clock,
  ExternalLink,
  Flame,
  HeartHandshake,
  Leaf,
  LocateFixed,
  LogOut,
  MapPin,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Thermometer,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  fetchDonations,
  fetchIncomingBookings,
  fetchMyBookings,
  fetchMyWaitlist,
  fetchRequests,
  fulfillRequest,
  joinWaitlist,
} from './api';
import { BookDialog } from './components/BookDialog';
import { DonateDialog } from './components/DonateDialog';
import { MyActivityDialog } from './components/MyActivityDialog';
import { RequestDialog } from './components/RequestDialog';
import {
  CATEGORIES,
  DIETARY_OPTIONS,
  downloadImpactCertificate,
  formatTimeRemaining,
  haversineKm,
  IMAGE_MAP,
  mapsSearchUrl,
} from './constants';
import {
  auth,
  db,
  ensureLocalhostOrigin,
  handleFirestoreError,
  isEmbeddedPreview,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  handleCardTiltLeave,
  handleCardTiltMove,
  useScrollMotion,
} from './hooks/useScrollMotion';
import type {
  Booking,
  DietaryTag,
  Donation,
  FoodCategory,
  FoodRequest,
  WaitlistEntry,
} from './types';

export default function App() {
  useScrollMotion();

  const [donations, setDonations] = useState<Donation[]>([]);
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [incomingBookings, setIncomingBookings] = useState<Booking[]>([]);
  const [myWaitlist, setMyWaitlist] = useState<WaitlistEntry[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<FoodCategory | 'all'>('all');
  const [selectedDietary, setSelectedDietary] = useState<DietaryTag[]>([]);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [onlyFlash, setOnlyFlash] = useState(false);
  const [onlyBulk, setOnlyBulk] = useState(false);

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locLoading, setLocLoading] = useState(false);

  const [bookingTarget, setBookingTarget] = useState<Donation | null>(null);
  const [donateOpen, setDonateOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [busyWaitlistId, setBusyWaitlistId] = useState<string | null>(null);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);

  const [toast, setToast] = useState<string>('');
  const [authWarning, setAuthWarning] = useState<{
    message: string;
    showBrowserLink: boolean;
  } | null>(null);
  const [embedded] = useState(() => isEmbeddedPreview());
  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '#';

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    ensureLocalhostOrigin();
  }, []);

  const refreshPublicData = useCallback(async () => {
    try {
      const [list, reqList] = await Promise.all([fetchDonations(), fetchRequests()]);
      setDonations(list);
      setRequests(reqList);
    } catch (err) {
      console.error('Failed to load community data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshUserData = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setMyBookings([]);
      setIncomingBookings([]);
      setMyWaitlist([]);
      return;
    }
    try {
      const [mine, incoming, wl] = await Promise.all([
        fetchMyBookings(),
        fetchIncomingBookings(),
        fetchMyWaitlist(),
      ]);
      setMyBookings(mine);
      setIncomingBookings(incoming);
      setMyWaitlist(wl);
    } catch (err) {
      console.error('Failed to refresh user data:', err);
    }
  }, []);

  useEffect(() => {
    refreshPublicData();

    const donQ = query(collection(db, 'donations'), orderBy('createdAt', 'desc'), limit(100));
    const unsubDon = onSnapshot(
      donQ,
      (snap) => {
        if (!snap.empty) {
          setDonations(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Donation));
          setLoading(false);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'donations'),
    );

    const reqQ = query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(100));
    const unsubReq = onSnapshot(
      reqQ,
      (snap) => {
        if (!snap.empty) {
          setRequests(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as FoodRequest));
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'requests'),
    );

    return () => {
      unsubDon();
      unsubReq();
    };
  }, [refreshPublicData]);

  useEffect(() => {
    let unsubMine: Unsubscribe | null = null;
    let unsubIncoming: Unsubscribe | null = null;
    let unsubWait: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      unsubMine?.();
      unsubIncoming?.();
      unsubWait?.();
      unsubMine = null;
      unsubIncoming = null;
      unsubWait = null;
      setUser(nextUser);

      if (!nextUser) {
        setMyBookings([]);
        setIncomingBookings([]);
        setMyWaitlist([]);
        return;
      }

      setAuthWarning(null);
      refreshUserData(nextUser);

      unsubMine = onSnapshot(
        query(collection(db, 'bookings'), where('recipientId', '==', nextUser.uid), limit(100)),
        (snap) => {
          setMyBookings(
            snap.docs
              .map((doc) => ({ id: doc.id, ...doc.data() }) as Booking)
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'bookings'),
      );

      unsubIncoming = onSnapshot(
        query(collection(db, 'bookings'), where('donorId', '==', nextUser.uid), limit(100)),
        (snap) => {
          setIncomingBookings(
            snap.docs
              .map((doc) => ({ id: doc.id, ...doc.data() }) as Booking)
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'bookings'),
      );

      unsubWait = onSnapshot(
        query(collection(db, 'waitlist'), where('userId', '==', nextUser.uid), limit(50)),
        (snap) => {
          setMyWaitlist(
            snap.docs
              .map((doc) => ({ id: doc.id, ...doc.data() }) as WaitlistEntry)
              .filter((e) => e.status !== 'left'),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'waitlist'),
      );
    });

    return () => {
      unsubAuth();
      unsubMine?.();
      unsubIncoming?.();
      unsubWait?.();
    };
  }, [refreshUserData]);

  const handleSignIn = useCallback(async () => {
    setAuthWarning(null);
    const res = await signInWithGoogle();
    if (res.user) {
      showToast(`Welcome, ${res.user.displayName || 'friend'}!`);
    } else if (res.errorMessage) {
      setAuthWarning({
        message: res.errorMessage,
        showBrowserLink: Boolean(res.needsExternalBrowser || embedded),
      });
    }
  }, [embedded, showToast]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    showToast('Signed out.');
  }, [showToast]);

  const handleLocateUser = () => {
    if (!navigator.geolocation) {
      showToast('Location access is not supported on this device.');
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocLoading(false);
        showToast('Showing live pickup distances where donors pinned GPS.');
      },
      () => {
        setLocLoading(false);
        showToast('Location denied — use the Directions link on any listing instead.');
      },
      { enableHighAccuracy: false, timeout: 6000 },
    );
  };

  const handleJoinWaitlist = async (d: Donation) => {
    setBusyWaitlistId(d.id);
    try {
      let currentUser = user;
      if (!currentUser) {
        const res = await signInWithGoogle();
        if (!res.user) {
          if (res.errorMessage) {
            setAuthWarning({
              message: res.errorMessage,
              showBrowserLink: Boolean(res.needsExternalBrowser || embedded),
            });
          }
          setBusyWaitlistId(null);
          return;
        }
        currentUser = res.user;
      }
      const res = await joinWaitlist(d.id, 1);
      showToast(
        res.alreadyJoined
          ? 'You’re already on this waitlist.'
          : 'Added to waitlist! We’ll highlight when portions open.',
      );
      refreshPublicData();
      refreshUserData(currentUser);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not join waitlist.');
    } finally {
      setBusyWaitlistId(null);
    }
  };

  const handlePledgeRequest = async (req: FoodRequest) => {
    const remaining = Math.max(0, req.neededPortions - req.fulfilledPortions);
    if (remaining <= 0) return;
    const raw = window.prompt(
      `How many portions can you pledge toward "${req.title}"? (1–${remaining})`,
      String(Math.min(10, remaining)),
    );
    if (!raw) return;
    const qty = Number(raw);
    if (!Number.isInteger(qty) || qty < 1 || qty > remaining) {
      showToast(`Please enter a whole number between 1 and ${remaining}.`);
      return;
    }

    setBusyRequestId(req.id);
    try {
      let currentUser = user;
      if (!currentUser) {
        const res = await signInWithGoogle();
        if (!res.user) {
          if (res.errorMessage) {
            setAuthWarning({
              message: res.errorMessage,
              showBrowserLink: Boolean(res.needsExternalBrowser || embedded),
            });
          }
          setBusyRequestId(null);
          return;
        }
        currentUser = res.user;
      }
      await fulfillRequest(req.id, qty);
      showToast(`Thank you! Pledged ${qty} portion(s) to ${req.organizationName}.`);
      refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not record pledge.');
    } finally {
      setBusyRequestId(null);
    }
  };

  const getDistanceLabel = useCallback(
    (d: Donation): string | null => {
      if (!userCoords || typeof d.lat !== 'number' || typeof d.lng !== 'number') return null;
      const km = haversineKm(userCoords.lat, userCoords.lng, d.lat, d.lng);
      const minsWalk = Math.round((km / 4.5) * 60);
      return km < 1 ? `${Math.round(km * 1000)} m (~${minsWalk}m walk)` : `${km.toFixed(1)} km`;
    },
    [userCoords],
  );

  const toggleDietaryFilter = (tag: DietaryTag) => {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const filteredDonations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return donations.filter((d) => {
      const timeInfo = formatTimeRemaining(d.pickupWindowEnd);
      if (onlyAvailable && (d.status !== 'available' || d.remainingPortions <= 0)) return false;
      if (onlyFlash && (d.status !== 'available' || d.remainingPortions <= 0 || timeInfo.minutesLeft <= 0 || timeInfo.minutesLeft > 90)) {
        return false;
      }
      if (onlyBulk && !d.bulkRescue) return false;
      if (category !== 'all' && d.category !== category) return false;
      if (selectedDietary.length > 0 && !selectedDietary.every((tag) => (d.dietaryTags || []).includes(tag))) {
        return false;
      }
      if (q) {
        const hay = `${d.title} ${d.description} ${d.donorName} ${d.area} ${d.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [donations, searchQuery, category, selectedDietary, onlyAvailable, onlyFlash, onlyBulk]);

  const stats = useMemo(() => {
    let availablePortions = 0;
    let liveListings = 0;
    let claimedPortions = 0;
    let flashCount = 0;
    for (const d of donations) {
      if (d.status === 'available' && d.remainingPortions > 0) {
        liveListings += 1;
        availablePortions += d.remainingPortions;
        const mins = formatTimeRemaining(d.pickupWindowEnd).minutesLeft;
        if (mins > 0 && mins <= 90) flashCount += 1;
      }
      claimedPortions += Math.max(0, d.totalPortions - d.remainingPortions);
    }
    const kgSaved = (claimedPortions * 0.45).toFixed(1);
    const co2Kg = (claimedPortions * 0.45 * 2.5).toFixed(1);
    return { availablePortions, liveListings, claimedPortions, flashCount, kgSaved, co2Kg };
  }, [donations]);

  const myDonations = useMemo(
    () => (user ? donations.filter((d) => d.ownerId === user.uid) : []),
    [donations, user],
  );

  const waitlistByDonation = useMemo(() => {
    const map = new Map<string, WaitlistEntry>();
    for (const w of myWaitlist) map.set(w.donationId, w);
    return map;
  }, [myWaitlist]);

  const notifiedWaitlist = useMemo(
    () => myWaitlist.filter((w) => w.status === 'notified'),
    [myWaitlist],
  );

  const activeBookingsCount = useMemo(
    () => myBookings.filter((b) => b.status === 'confirmed').length,
    [myBookings],
  );

  const userInitial = (user?.displayName || user?.email || 'U').slice(0, 1).toUpperCase();

  return (
    <>
      <div id="scroll-progress-bar" className="scroll-progress-bar" aria-hidden="true" />

      <header className="site-header">
        <div className="container header-inner">
          <a href="#top" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Leaf size={19} strokeWidth={2.2} />
            </span>
            HarvestShare
          </a>

          <nav className="main-nav" aria-label="Primary">
            <a href="#browse" className="nav-link">Browse food</a>
            <a href="#requests" className="nav-link">Request board</a>
            <a href="#impact" className="nav-link">Impact</a>
            <button type="button" className="nav-link" onClick={() => setActivityOpen(true)}>
              Pickups{activeBookingsCount + notifiedWaitlist.length > 0 ? ` (${activeBookingsCount + notifiedWaitlist.length})` : ''}
            </button>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm desktop-only"
              onClick={() => setActivityOpen(true)}
            >
              <ShoppingBag size={16} aria-hidden="true" />
              My pass{activeBookingsCount > 0 ? ` (${activeBookingsCount})` : ''}
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setDonateOpen(true)}
            >
              <Plus size={16} aria-hidden="true" />
              Donate
            </button>

            {user ? (
              <div className="user-pill">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Profile'}
                    className="user-avatar"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="user-avatar" aria-hidden="true">{userInitial}</span>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ minBlockSize: '32px', paddingInline: '0.4rem' }}
                  aria-label="Sign out"
                  onClick={handleSignOut}
                >
                  <LogOut size={15} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-sm desktop-only"
                onClick={handleSignIn}
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {authWarning && (
          <div className="container">
            <div className="status-banner status-banner-warn" role="alert">
              <span>{authWarning.message}</span>
              {authWarning.showBrowserLink && (
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  Open in Browser to Sign In
                </a>
              )}
            </div>
          </div>
        )}

        {notifiedWaitlist.length > 0 && (
          <div className="container">
            <div className="status-banner status-banner-success" role="status">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                <Bell size={16} aria-hidden="true" />
                <strong>Spot opened!</strong> Portions reopened on “{notifiedWaitlist[0].donationTitle}”.
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const target = donations.find((d) => d.id === notifiedWaitlist[0].donationId);
                  if (target && target.remainingPortions > 0) setBookingTarget(target);
                  else setActivityOpen(true);
                }}
              >
                Claim now
              </button>
            </div>
          </div>
        )}

        <section className="hero hero-3d-stage">
          <div className="container hero-grid">
            <div className="hero-copy-layer">
              <h1 className="hero-title">
                Share today’s fresh surplus before it goes to waste.
              </h1>
              <p className="hero-subtitle">
                Reserve remaining portions with a scannable QR pickup pass, verify food safety at a glance, join waitlists on sold-out drops, or fulfill live shelter requests.
              </p>

              <div className="hero-actions">
                <a href="#browse" className="btn btn-primary btn-lg">
                  <UtensilsCrossed size={18} aria-hidden="true" />
                  Browse fresh food
                </a>
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={() => setDonateOpen(true)}
                >
                  <HeartHandshake size={18} aria-hidden="true" />
                  Donate / Bulk rescue
                </button>
              </div>

              <div className="hero-stats" aria-label="Live availability summary">
                <div>
                  <span className="stat-value">{stats.availablePortions}</span>
                  <span className="stat-label">portions left now</span>
                </div>
                <div>
                  <span className="stat-value">{stats.flashCount}</span>
                  <span className="stat-label">closing within 90m</span>
                </div>
                <div>
                  <span className="stat-value">{requests.filter((r) => r.status === 'open').length}</span>
                  <span className="stat-label">open shelter requests</span>
                </div>
              </div>
            </div>

            <div className="hero-media-3d-wrap">
              <div className="hero-media hero-media-3d">
                <img
                  src={IMAGE_MAP.hero}
                  alt="Sunlit table of freshly baked sourdough loaves, garden vegetables, and packed warm meal bowls ready for local pickup"
                  fetchPriority="high"
                />
                <div className="hero-float-chip">
                  <Zap size={14} aria-hidden="true" />
                  <span>Auto-release holds prevent no-shows</span>
                </div>
                <div className="hero-caption">
                  <div>
                    <strong>QR Pickup Pass &amp; Safety Stamps</strong>
                    <span>Every listing shows storage temp, prep time &amp; allergens</span>
                  </div>
                  <span className="badge badge-free">Verified</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="browse" className="catalog-section">
          <div className="container">
            <div className="section-header reveal-3d">
              <div>
                <h2 className="section-title">Remaining fresh food near you</h2>
                <p className="section-desc">
                  Check live portions, safety stamps, and pickup deadlines — or join a waitlist if claimed.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={locLoading}
                  onClick={handleLocateUser}
                >
                  <LocateFixed size={15} aria-hidden="true" />
                  {locLoading ? 'Locating…' : userCoords ? 'Distance on' : 'Check distance'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActivityOpen(true)}
                >
                  <ShoppingBag size={15} aria-hidden="true" />
                  My pass{activeBookingsCount > 0 ? ` (${activeBookingsCount})` : ''}
                </button>
              </div>
            </div>

            <search>
              <form
                className="filter-panel reveal-3d"
                onSubmit={(e) => e.preventDefault()}
                aria-label="Filter available food donations"
              >
                <div className="filter-top-row">
                  <div className="search-box">
                    <label htmlFor="food-search" className="visually-hidden">
                      Search food, donor, or neighborhood
                    </label>
                    <Search size={18} className="search-icon" aria-hidden="true" />
                    <input
                      id="food-search"
                      type="search"
                      className="search-input"
                      placeholder="Search sourdough, rice bowls, Indiranagar…"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <button
                    type="button"
                    className={`filter-chip flash-chip${onlyFlash ? ' is-active' : ''}`}
                    aria-pressed={onlyFlash}
                    onClick={() => setOnlyFlash((v) => !v)}
                  >
                    <Flame size={14} aria-hidden="true" />
                    Flash (&lt;90m){stats.flashCount > 0 ? ` · ${stats.flashCount}` : ''}
                  </button>

                  <button
                    type="button"
                    className="filter-chip dietary-chip"
                    aria-pressed={onlyBulk}
                    onClick={() => setOnlyBulk((v) => !v)}
                  >
                    <Package size={14} aria-hidden="true" />
                    Bulk rescue
                  </button>

                  <label className="toggle-label">
                    <input
                      type="checkbox"
                      checked={onlyAvailable}
                      onChange={(e) => setOnlyAvailable(e.target.checked)}
                    />
                    In stock only
                  </label>
                </div>

                <div className="chip-row-scroll" role="group" aria-label="Food categories">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      className="filter-chip"
                      aria-pressed={category === c.value}
                      onClick={() => setCategory(c.value)}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="chip-row" role="group" aria-label="Dietary preferences">
                  {DIETARY_OPTIONS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="filter-chip dietary-chip"
                      aria-pressed={selectedDietary.includes(tag)}
                      onClick={() => toggleDietaryFilter(tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>

                <div className="filter-meta">
                  <span>
                    Showing <strong>{filteredDonations.length}</strong>{' '}
                    {filteredDonations.length === 1 ? 'listing' : 'listings'}
                  </span>
                  {(searchQuery || category !== 'all' || selectedDietary.length > 0 || onlyAvailable || onlyFlash || onlyBulk) && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setSearchQuery('');
                        setCategory('all');
                        setSelectedDietary([]);
                        setOnlyAvailable(false);
                        setOnlyFlash(false);
                        setOnlyBulk(false);
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </form>
            </search>

            {loading ? (
              <div className="food-grid" aria-busy="true" aria-label="Loading food listings">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="skeleton-card" />
                ))}
              </div>
            ) : filteredDonations.length === 0 ? (
              <div className="empty-state">
                <UtensilsCrossed size={32} color="var(--primary)" aria-hidden="true" style={{ margin: '0 auto' }} />
                <h3>No matching food listings right now</h3>
                <p>Try widening your filters, or post your surplus food for neighbors and shelters.</p>
                <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setCategory('all');
                      setSelectedDietary([]);
                      setOnlyAvailable(false);
                      setOnlyFlash(false);
                      setOnlyBulk(false);
                    }}
                  >
                    Reset filters
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => setDonateOpen(true)}>
                    Donate food
                  </button>
                </div>
              </div>
            ) : (
              <div className="food-grid">
                {filteredDonations.map((d) => {
                  const pct =
                    d.totalPortions > 0
                      ? Math.max(0, Math.min(100, Math.round((d.remainingPortions / d.totalPortions) * 100)))
                      : 0;
                  const isLow =
                    d.remainingPortions > 0 &&
                    d.remainingPortions <= Math.max(3, Math.ceil(d.totalPortions * 0.3));
                  const timeLeft = formatTimeRemaining(d.pickupWindowEnd);
                  const isBookable =
                    d.status === 'available' &&
                    d.remainingPortions > 0 &&
                    timeLeft.minutesLeft > 0;
                  const waitEntry = waitlistByDonation.get(d.id);
                  const distLabel = getDistanceLabel(d);

                  return (
                    <article
                      key={d.id}
                      className={`food-card card-3d${isBookable ? '' : ' is-claimed'}`}
                      onPointerMove={handleCardTiltMove}
                      onPointerLeave={handleCardTiltLeave}
                    >
                      <div className="card-media">
                        <img
                          src={IMAGE_MAP[d.imageKey] || IMAGE_MAP.meals}
                          alt={d.title}
                          loading="lazy"
                        />
                        <div className="card-badges">
                          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                            {d.priceType === 'free' ? (
                              <span className="badge badge-free">Free</span>
                            ) : (
                              <span className="badge badge-price">₹{d.suggestedPrice} share</span>
                            )}
                            {d.bulkRescue && (
                              <span className="badge badge-bulk">Bulk rescue</span>
                            )}
                          </div>

                          {!isBookable ? (
                            <span className="badge badge-muted">
                              {d.status === 'closed'
                                ? 'Closed'
                                : d.remainingPortions <= 0
                                  ? 'All claimed'
                                  : 'Window ended'}
                            </span>
                          ) : (
                            <span className={`badge ${timeLeft.urgent ? 'badge-urgent' : 'badge-window'}`}>
                              <Clock size={12} aria-hidden="true" />
                              {timeLeft.label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="card-body">
                        <div className="card-donor">
                          <span>{d.donorName}</span>
                          <a
                            href={mapsSearchUrl(d.pickupLocation, d.area, d.lat, d.lng)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="card-area card-area-link"
                            title="Open directions in Google Maps"
                          >
                            <MapPin size={13} aria-hidden="true" />
                            {d.area}
                            {distLabel ? ` · ${distLabel}` : ''}
                            <ExternalLink size={11} aria-hidden="true" />
                          </a>
                        </div>
                        <h3 className="card-title">{d.title}</h3>
                        <p className="card-desc">{d.description}</p>

                        <div className="safety-inline">
                          <span className="safety-chip">
                            <Thermometer size={12} aria-hidden="true" />
                            {d.storageTemp || 'Room temp'}
                          </span>
                          <span className="safety-chip-soft">
                            {d.preparedAtLabel || d.freshnessNote || 'Listed today'}
                          </span>
                        </div>

                        {d.dietaryTags && d.dietaryTags.length > 0 && (
                          <div className="card-tags">
                            {d.dietaryTags.slice(0, 3).map((tag) => (
                              <span key={tag} className="tag">{tag}</span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="card-footer">
                        <div className="portions-row">
                          <span className={`portions-strong${isLow ? ' is-low' : ''}`}>
                            {d.remainingPortions} of {d.totalPortions} {d.unitLabel} left
                          </span>
                          <span className="portions-time">{d.pickupWindowLabel}</span>
                        </div>
                        <div
                          className="progress-track"
                          role="progressbar"
                          aria-label={`${d.remainingPortions} of ${d.totalPortions} portions remaining`}
                          aria-valuemin={0}
                          aria-valuemax={d.totalPortions}
                          aria-valuenow={d.remainingPortions}
                        >
                          <div
                            className={`progress-fill${isLow ? ' is-low' : ''}`}
                            style={{ inlineSize: `${pct}%` }}
                          />
                        </div>
                        <div className="card-cta-row">
                          {isBookable ? (
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => setBookingTarget(d)}
                            >
                              {waitEntry?.status === 'notified'
                                ? 'Spot opened — Book now'
                                : d.bulkRescue
                                  ? 'Claim bulk portions'
                                  : 'Book remaining portions'}
                            </button>
                          ) : d.status !== 'closed' && timeLeft.minutesLeft > 0 ? (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              disabled={busyWaitlistId === d.id || Boolean(waitEntry)}
                              onClick={() => handleJoinWaitlist(d)}
                            >
                              <Bell size={15} aria-hidden="true" />
                              {waitEntry
                                ? 'On waitlist'
                                : busyWaitlistId === d.id
                                  ? 'Joining…'
                                  : `Join waitlist${d.waitlistCount ? ` (${d.waitlistCount})` : ''}`}
                            </button>
                          ) : (
                            <button type="button" className="btn btn-secondary" disabled>
                              Pickup ended
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Inverted Demand-First Food Request Board */}
        <section id="requests" className="requests-section">
          <div className="container">
            <div className="section-header reveal-3d">
              <div>
                <h2 className="section-title">Live Community Request Board</h2>
                <p className="section-desc">
                  Shelters, hostels, and NGOs post what they need today — match surplus catering or groceries directly to real demand.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setRequestOpen(true)}
              >
                <Plus size={16} aria-hidden="true" />
                Post a food request
              </button>
            </div>

            <div className="requests-grid">
              {requests.map((r) => {
                const pct =
                  r.neededPortions > 0
                    ? Math.min(100, Math.round((r.fulfilledPortions / r.neededPortions) * 100))
                    : 0;
                const remaining = Math.max(0, r.neededPortions - r.fulfilledPortions);
                return (
                  <article
                    key={r.id}
                    className="request-card card-3d"
                    onPointerMove={handleCardTiltMove}
                    onPointerLeave={handleCardTiltLeave}
                  >
                    <div className="request-head">
                      <span className="tag">{r.organizationType}</span>
                      <span className={`status-pill ${r.status === 'fulfilled' ? 'status-picked_up' : 'status-available'}`}>
                        {r.status === 'fulfilled' ? 'Fulfilled' : `${remaining} needed`}
                      </span>
                    </div>
                    <h3 className="card-title">{r.title}</h3>
                    <p className="request-org">
                      <strong>{r.organizationName}</strong> · {r.area} · {r.neededByLabel}
                    </p>
                    {r.notes && <p className="card-desc">{r.notes}</p>}
                    {r.dietaryNeeds && r.dietaryNeeds.length > 0 && (
                      <div className="card-tags">
                        {r.dietaryNeeds.map((t) => (
                          <span key={t} className="tag">{t}</span>
                        ))}
                      </div>
                    )}
                    <div className="portions-row" style={{ marginBlockStart: 'auto' }}>
                      <span className="portions-strong">
                        {r.fulfilledPortions} of {r.neededPortions} pledged
                      </span>
                      <span className="portions-time">{pct}% filled</span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ inlineSize: `${pct}%` }} />
                    </div>
                    <button
                      type="button"
                      className={r.status === 'open' ? 'btn btn-secondary' : 'btn btn-ghost'}
                      disabled={r.status !== 'open' || busyRequestId === r.id}
                      onClick={() => handlePledgeRequest(r)}
                    >
                      {r.status === 'open'
                        ? busyRequestId === r.id
                          ? 'Saving pledge…'
                          : 'Pledge portions'
                        : 'Goal reached'}
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Community Impact Ledger */}
        <section id="impact" className="impact-section">
          <div className="container">
            <div className="impact-banner reveal-3d">
              <div>
                <h2 className="section-title">Verified Community Impact</h2>
                <p className="section-desc">
                  Every portion reserved and rescued prevents fresh food from ending up in landfills.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  downloadImpactCertificate({
                    donorName: user?.displayName || 'HarvestShare Community',
                    mealsRescued: stats.claimedPortions,
                    listingsCount: donations.length,
                  })
                }
              >
                <Award size={16} aria-hidden="true" />
                Download impact certificate
              </button>
            </div>

            <div className="impact-grid">
              <div className="impact-stat-card reveal-3d">
                <strong>{stats.claimedPortions}</strong>
                <span>Fresh portions rescued</span>
              </div>
              <div className="impact-stat-card reveal-3d">
                <strong>{stats.kgSaved} kg</strong>
                <span>Estimated food saved</span>
              </div>
              <div className="impact-stat-card reveal-3d">
                <strong>{stats.co2Kg} kg</strong>
                <span>Estimated CO₂e avoided</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3D Scroll-Driven How It Works */}
        <section id="how-it-works" className="how-section">
          <div className="container">
            <h2 className="section-title reveal-3d">Built to rescue food without the friction</h2>
            <p className="section-desc reveal-3d">
              Designed so surplus food moves safely from kitchens to tables within the same day.
            </p>
            <div className="steps-grid steps-3d-wrap">
              <div className="step-card step-layer-1">
                <span className="step-num" aria-hidden="true">1</span>
                <h3>Safety-stamped listings</h3>
                <p>
                  Post standard or bulk event surplus with temperature, preparation time, allergens, and optional GPS coordinates so recipients trust every meal.
                </p>
              </div>
              <div className="step-card step-layer-2">
                <span className="step-num" aria-hidden="true">2</span>
                <h3>No-show-proof reservations</h3>
                <p>
                  Confirm “I’m on my way” to lock your hold. Unconfirmed holds auto-release back to waitlisted neighbors so food never sits unclaimed.
                </p>
              </div>
              <div className="step-card step-layer-3">
                <span className="step-num" aria-hidden="true">3</span>
                <h3>QR pickup &amp; impact receipt</h3>
                <p>
                  Show your offline-ready QR pass at the counter. Donors clear queues in seconds and download verified CSR impact certificates.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Leaf size={17} color="var(--primary)" aria-hidden="true" />
            <strong>HarvestShare</strong>
            <span>— Saving fresh food together.</span>
          </div>
          <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
            <a href="#browse" className="nav-link">Browse listings</a>
            <a href="#requests" className="nav-link">Request board</a>
            <button type="button" className="nav-link" onClick={() => setDonateOpen(true)}>
              Donate food
            </button>
            <button type="button" className="nav-link" onClick={() => setActivityOpen(true)}>
              My pickups
            </button>
          </div>
        </div>
      </footer>

      <BookDialog
        donation={bookingTarget}
        user={user}
        distanceLabel={bookingTarget ? getDistanceLabel(bookingTarget) : null}
        onClose={() => setBookingTarget(null)}
        onBooked={(booking) => {
          showToast(`Reserved! QR pass ready (${booking.pickupCode})`);
          refreshPublicData();
          refreshUserData(auth.currentUser);
        }}
        onCheckedIn={() => {
          showToast('Checked in! Your hold is locked.');
          refreshUserData(auth.currentUser);
        }}
        onAuthWarning={(message, showBrowserLink) =>
          setAuthWarning({ message, showBrowserLink })
        }
      />

      <DonateDialog
        open={donateOpen}
        user={user}
        onClose={() => setDonateOpen(false)}
        onCreated={() => {
          showToast('Your food donation is now live!');
          refreshPublicData();
        }}
        onAuthWarning={(message, showBrowserLink) =>
          setAuthWarning({ message, showBrowserLink })
        }
      />

      <RequestDialog
        open={requestOpen}
        user={user}
        onClose={() => setRequestOpen(false)}
        onCreated={() => {
          showToast('Food request posted to the community board!');
          refreshPublicData();
        }}
        onAuthWarning={(message, showBrowserLink) =>
          setAuthWarning({ message, showBrowserLink })
        }
      />

      <MyActivityDialog
        open={activityOpen}
        user={user}
        myBookings={myBookings}
        incomingBookings={incomingBookings}
        myDonations={myDonations}
        myWaitlist={myWaitlist}
        onClose={() => setActivityOpen(false)}
        onRefresh={async () => {
          await Promise.all([refreshPublicData(), refreshUserData(auth.currentUser)]);
        }}
        onSignIn={handleSignIn}
        onOpenBookingForDonation={(donationId) => {
          const d = donations.find((item) => item.id === donationId);
          if (d && d.remainingPortions > 0) setBookingTarget(d);
          else showToast('That listing is currently unavailable.');
        }}
        onToast={showToast}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </>
  );
}
