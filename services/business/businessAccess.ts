import { getDatabase } from '../../database/migrations/init';
import { BusinessVerificationStatus } from '../../types';

export interface OwnerBusinessSummary {
  id: string;
  name: string;
  category: string;
  verification_status: BusinessVerificationStatus;
  verification_note: string | null;
}

export interface OwnerBusinessAccess {
  business: OwnerBusinessSummary | null;
  status: BusinessVerificationStatus | 'none';
  isApproved: boolean;
  canManageBusiness: boolean;
  note: string | null;
}

export interface BusinessProfileFormInput {
  name: string;
  description: string;
  address: string;
  contactNumber?: string;
  email?: string;
  website?: string;
}

export interface BusinessProfileValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  messages: string[];
}

export function isBusinessApproved(status: string | null | undefined): boolean {
  return status === 'approved';
}

export function getApprovalLockInfo(
  status: BusinessVerificationStatus | 'none',
  note?: string | null
): { title: string; badge: string; message: string; actionLabel: string } {
  switch (status) {
    case 'pending':
      return {
        title: 'Waiting for Admin Approval',
        badge: 'Pending Review',
        message:
          'Your business verification is currently under administrator review. You will be able to manage products, services, prices, facilities, and photos once an administrator approves your business.',
        actionLabel: 'View Business Profile',
      };
    case 'rejected':
      return {
        title: 'Verification Rejected',
        badge: 'Rejected',
        message: note
          ? `Your verification was rejected: "${note}". Update your business profile and documents, then resubmit for admin approval.`
          : 'Your verification was rejected. Please update your business profile and documents, then resubmit for admin approval.',
        actionLabel: 'Update & Resubmit Profile',
      };
    case 'suspended':
      return {
        title: 'Business Suspended',
        badge: 'Suspended',
        message: note
          ? `Your business is currently suspended: "${note}". Contact an administrator for assistance.`
          : 'Your business is currently suspended by an administrator. Management actions are disabled.',
        actionLabel: 'View Business Profile',
      };
    case 'not_submitted':
      return {
        title: 'Admin Approval Required',
        badge: 'Not Submitted',
        message:
          'Save your business profile, upload your ownership documents, and submit for verification. An administrator must approve your business before you can add or manage business listings, products, services, prices, facilities, or photos.',
        actionLabel: 'Submit for Verification',
      };
    case 'none':
    default:
      return {
        title: 'Admin Approval Required',
        badge: 'No Business Profile',
        message:
          'Complete your business profile, upload ownership documents, and wait for administrator approval before adding or managing anything in the Business Portal.',
        actionLabel: 'Complete Business Profile',
      };
  }
}

export function validateBusinessProfileInput(
  input: BusinessProfileFormInput
): BusinessProfileValidationResult {
  const errors: Record<string, string> = {};

  if (!input.name.trim()) {
    errors.name = 'Business name is required.';
  }
  if (!input.description.trim()) {
    errors.description = 'Description is required.';
  }
  if (!input.address.trim()) {
    errors.address = 'Address is required.';
  }

  const email = input.email?.trim() ?? '';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address (e.g. business@example.com).';
  }

  const website = input.website?.trim() ?? '';
  if (website && !/^https?:\/\/[^\s]+\.[^\s]+/i.test(website)) {
    errors.website = 'Enter a valid website URL starting with http:// or https://.';
  }

  const contact = input.contactNumber?.trim() ?? '';
  if (contact && contact.replace(/[^\d]/g, '').length < 7) {
    errors.contactNumber = 'Enter a valid contact number with at least 7 digits.';
  }

  const messages = Object.values(errors);
  return { valid: messages.length === 0, errors, messages };
}

export async function getOwnerBusinessAccess(userId: string): Promise<OwnerBusinessAccess> {
  const db = await getDatabase();
  const business = await db.getFirstAsync<OwnerBusinessSummary>(
    `SELECT id, name, category, verification_status, verification_note
     FROM businesses
     WHERE owner_id = ?
     LIMIT 1`,
    [userId]
  );

  if (!business) {
    return {
      business: null,
      status: 'none',
      isApproved: false,
      canManageBusiness: false,
      note: null,
    };
  }

  const approved = isBusinessApproved(business.verification_status);
  return {
    business,
    status: business.verification_status,
    isApproved: approved,
    canManageBusiness: approved,
    note: business.verification_note ?? null,
  };
}
