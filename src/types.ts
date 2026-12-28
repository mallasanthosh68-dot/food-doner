export type FoodCategory = 'bakery' | 'produce' | 'meals' | 'fruit' | 'cafe';

export type DonorType =
  | 'Bakery'
  | 'Restaurant'
  | 'Grocery'
  | 'Community Kitchen'
  | 'Event Caterer'
  | 'Neighbor';

export type ImageKey = FoodCategory | 'hero';

export type DietaryTag =
  | 'Vegetarian'
  | 'Vegan'
  | 'Gluten-Free'
  | 'Halal'
  | 'Dairy-Free'
  | 'Nut-Free';

export type Allergen = 'Gluten' | 'Dairy' | 'Nuts' | 'Soy' | 'Eggs' | 'Sesame';

export type StorageTemp = 'Hot' | 'Chilled' | 'Room temp';

export type DonationStatus = 'available' | 'claimed' | 'closed';

export interface Donation {
  id: string;
  title: string;
  description: string;
  category: FoodCategory;
  dietaryTags: DietaryTag[];
  allergens?: Allergen[];
  storageTemp?: StorageTemp;
  preparedAtLabel?: string;
  reheatNote?: string;
  bulkRescue?: boolean;
  donorName: string;
  donorType: DonorType;
  ownerId: string;
  area: string;
  pickupLocation: string;
  lat?: number;
  lng?: number;
  pickupWindowLabel: string;
  pickupWindowEnd: string;
  freshnessNote: string;
  unitLabel: string;
  totalPortions: number;
  remainingPortions: number;
  waitlistCount?: number;
  priceType: 'free' | 'discounted';
  suggestedPrice: number;
  imageKey: ImageKey;
  status: DonationStatus;
  isSeeded?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'confirmed' | 'picked_up' | 'cancelled' | 'expired';

export interface Booking {
  id: string;
  donationId: string;
  donationTitle: string;
  donationImageKey: ImageKey;
  unitLabel?: string;
  donorName: string;
  donorId: string;
  recipientId: string;
  recipientName: string;
  portions: number;
  pickupCode: string;
  pickupWindowLabel: string;
  pickupLocation: string;
  holdExpiresAt?: string;
  checkedInAt?: string;
  note?: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WaitlistEntry {
  id: string;
  donationId: string;
  donationTitle: string;
  donorId: string;
  userId: string;
  userName: string;
  portionsWanted: number;
  status: 'waiting' | 'notified' | 'left';
  createdAt: string;
  updatedAt: string;
}

export type OrgType =
  | 'Shelter'
  | 'Community Kitchen'
  | 'NGO'
  | 'Student Hostel'
  | 'Neighborhood Group';

export interface FoodRequest {
  id: string;
  title: string;
  organizationName: string;
  organizationType: OrgType;
  ownerId: string;
  area: string;
  dietaryNeeds: DietaryTag[];
  neededPortions: number;
  fulfilledPortions: number;
  neededByLabel: string;
  neededByIso: string;
  notes?: string;
  status: 'open' | 'fulfilled' | 'closed';
  isSeeded?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDonationInput {
  title: string;
  description: string;
  category: FoodCategory;
  dietaryTags: DietaryTag[];
  allergens: Allergen[];
  storageTemp: StorageTemp;
  preparedAtLabel: string;
  reheatNote: string;
  bulkRescue: boolean;
  donorName: string;
  donorType: DonorType;
  area: string;
  pickupLocation: string;
  lat?: number;
  lng?: number;
  pickupWindowLabel: string;
  pickupWindowEnd: string;
  freshnessNote: string;
  unitLabel: string;
  totalPortions: number;
  priceType: 'free' | 'discounted';
  suggestedPrice: number;
  imageKey: ImageKey;
}

export interface CreateRequestInput {
  title: string;
  organizationName: string;
  organizationType: OrgType;
  area: string;
  dietaryNeeds: DietaryTag[];
  neededPortions: number;
  neededByLabel: string;
  neededByIso: string;
  notes: string;
}
