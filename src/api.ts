import { auth } from './firebase';
import type {
  Booking,
  CreateDonationInput,
  CreateRequestInput,
  Donation,
  FoodRequest,
  WaitlistEntry,
} from './types';

async function authHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google to continue.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }
  if (!response.ok) {
    const msg =
      typeof payload.error === 'string' && payload.error
        ? payload.error
        : `Request failed (${response.status}).`;
    throw new Error(msg);
  }
  return payload as T;
}

export async function fetchDonations(): Promise<Donation[]> {
  const res = await fetch('/api/donations');
  const data = await parseJsonOrThrow<{ donations: Donation[] }>(res);
  return data.donations;
}

export async function createDonation(input: CreateDonationInput): Promise<Donation> {
  const headers = await authHeaders();
  const res = await fetch('/api/donations', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ donation: Donation }>(res);
  return data.donation;
}

export async function updateDonationStatus(
  donationId: string,
  status: 'available' | 'closed',
): Promise<Donation> {
  const headers = await authHeaders();
  const res = await fetch(`/api/donations/${encodeURIComponent(donationId)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ status }),
  });
  const data = await parseJsonOrThrow<{ donation: Donation }>(res);
  return data.donation;
}

export async function deleteDonation(donationId: string): Promise<void> {
  const headers = await authHeaders();
  const res = await fetch(`/api/donations/${encodeURIComponent(donationId)}`, {
    method: 'DELETE',
    headers,
  });
  await parseJsonOrThrow<{ deleted: boolean }>(res);
}

export async function bookPortions(
  donationId: string,
  portions: number,
  note: string,
): Promise<{ booking: Booking; remainingPortions: number; donationStatus: string }> {
  const headers = await authHeaders();
  const res = await fetch('/api/bookings', {
    method: 'POST',
    headers,
    body: JSON.stringify({ donationId, portions, note }),
  });
  return parseJsonOrThrow<{
    booking: Booking;
    remainingPortions: number;
    donationStatus: string;
  }>(res);
}

export async function checkInBooking(bookingId: string): Promise<Booking> {
  const headers = await authHeaders();
  const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/checkin`, {
    method: 'POST',
    headers,
  });
  const data = await parseJsonOrThrow<{ booking: Booking }>(res);
  return data.booking;
}

export async function cancelBooking(bookingId: string): Promise<Booking> {
  const headers = await authHeaders();
  const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    headers,
  });
  const data = await parseJsonOrThrow<{ booking: Booking }>(res);
  return data.booking;
}

export async function completeBooking(bookingId: string): Promise<Booking> {
  const headers = await authHeaders();
  const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/complete`, {
    method: 'POST',
    headers,
  });
  const data = await parseJsonOrThrow<{ booking: Booking }>(res);
  return data.booking;
}

export async function verifyPickupCode(code: string): Promise<Booking> {
  const headers = await authHeaders();
  const res = await fetch('/api/bookings/verify-code', {
    method: 'POST',
    headers,
    body: JSON.stringify({ code }),
  });
  const data = await parseJsonOrThrow<{ booking: Booking }>(res);
  return data.booking;
}

export async function fetchMyBookings(): Promise<Booking[]> {
  const headers = await authHeaders();
  const res = await fetch('/api/my-bookings', { headers });
  const data = await parseJsonOrThrow<{ bookings: Booking[] }>(res);
  return data.bookings;
}

export async function fetchIncomingBookings(): Promise<Booking[]> {
  const headers = await authHeaders();
  const res = await fetch('/api/incoming-bookings', { headers });
  const data = await parseJsonOrThrow<{ bookings: Booking[] }>(res);
  return data.bookings;
}

export async function joinWaitlist(
  donationId: string,
  portionsWanted: number,
): Promise<{ entry: WaitlistEntry; alreadyJoined?: boolean }> {
  const headers = await authHeaders();
  const res = await fetch('/api/waitlist', {
    method: 'POST',
    headers,
    body: JSON.stringify({ donationId, portionsWanted }),
  });
  return parseJsonOrThrow<{ entry: WaitlistEntry; alreadyJoined?: boolean }>(res);
}

export async function leaveWaitlist(entryId: string): Promise<void> {
  const headers = await authHeaders();
  const res = await fetch(`/api/waitlist/${encodeURIComponent(entryId)}`, {
    method: 'DELETE',
    headers,
  });
  await parseJsonOrThrow<{ removed: boolean }>(res);
}

export async function fetchMyWaitlist(): Promise<WaitlistEntry[]> {
  const headers = await authHeaders();
  const res = await fetch('/api/my-waitlist', { headers });
  const data = await parseJsonOrThrow<{ waitlist: WaitlistEntry[] }>(res);
  return data.waitlist;
}

export async function fetchRequests(): Promise<FoodRequest[]> {
  const res = await fetch('/api/requests');
  const data = await parseJsonOrThrow<{ requests: FoodRequest[] }>(res);
  return data.requests;
}

export async function createRequest(input: CreateRequestInput): Promise<FoodRequest> {
  const headers = await authHeaders();
  const res = await fetch('/api/requests', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ request: FoodRequest }>(res);
  return data.request;
}

export async function fulfillRequest(
  requestId: string,
  portions: number,
): Promise<FoodRequest> {
  const headers = await authHeaders();
  const res = await fetch(`/api/requests/${encodeURIComponent(requestId)}/fulfill`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ portions }),
  });
  const data = await parseJsonOrThrow<{ request: FoodRequest }>(res);
  return data.request;
}
