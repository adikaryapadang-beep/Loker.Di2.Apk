import { VALIDATION_LIMITS } from '../types/loker';

/**
 * Normalizes Indonesian mobile numbers into E.164 +628... format.
 * Examples:
 * - "081234567890" -> "+6281234567890"
 * - "6281234567890" -> "+6281234567890"
 * - "81234567890" -> "+6281234567890"
 * - "+62 812-3456-7890" -> "+6281234567890"
 */
export function normalizeIndonesianPhone(raw: string): string {
  const digitsOnly = raw.replace(/[^0-9+]/g, '');
  if (!digitsOnly) return '';

  let cleaned = digitsOnly;
  if (cleaned.startsWith('+62')) {
    cleaned = cleaned.slice(3);
  } else if (cleaned.startsWith('62')) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.startsWith('0')) {
    cleaned = cleaned.slice(1);
  }

  cleaned = cleaned.replace(/[^0-9]/g, '').replace(/^0+/, '');
  if (!cleaned) return '';
  return `+62${cleaned}`;
}

export function isValidIndonesianPhone(normalizedPhone: string): boolean {
  return VALIDATION_LIMITS.PHONE_ID_REGEX.test(normalizedPhone);
}

export function formatPhoneForDisplay(phone: string): string {
  if (!phone) return '-';
  if (phone.startsWith('+62')) {
    const rest = phone.slice(3);
    if (rest.length >= 8) {
      return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
    }
    return `+62 ${rest}`;
  }
  return phone;
}

export function buildWhatsAppUrl(phoneNumber: string, postTitle: string): string {
  const digits = phoneNumber.replace(/[^0-9]/g, '');
  const message = encodeURIComponent(
    `Halo, saya melihat informasi "${postTitle}" di aplikasi LOKER.DI dan ingin menanyakan informasi lebih lanjut.`
  );
  return `https://wa.me/${digits}?text=${message}`;
}
