const GUEST_ID_KEY = 'lokerdi_guest_owner_id';
const GUEST_NAME_KEY = 'lokerdi_guest_display_name';
const GUEST_PHONE_KEY = 'lokerdi_guest_whatsapp';
const GUEST_POSTS_KEY = 'lokerdi_guest_post_ids';

export function getOrCreateGuestOwnerId(): string {
  try {
    const existing = localStorage.getItem(GUEST_ID_KEY);
    if (existing && /^guest_[a-zA-Z0-9_-]+$/.test(existing)) {
      return existing;
    }
    const fresh = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(GUEST_ID_KEY, fresh);
    return fresh;
  } catch {
    return `guest_${Date.now().toString(36)}`;
  }
}

export function getSavedGuestInfo(): { displayName: string; whatsappNumber: string } {
  try {
    return {
      displayName: localStorage.getItem(GUEST_NAME_KEY) || '',
      whatsappNumber: localStorage.getItem(GUEST_PHONE_KEY) || '',
    };
  } catch {
    return { displayName: '', whatsappNumber: '' };
  }
}

export function saveGuestInfo(displayName: string, whatsappNumber: string): void {
  try {
    localStorage.setItem(GUEST_NAME_KEY, displayName);
    localStorage.setItem(GUEST_PHONE_KEY, whatsappNumber);
  } catch {
    // Ignore storage errors
  }
}

export function getSavedGuestPostIds(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_POSTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function addSavedGuestPostId(postId: string): void {
  try {
    const current = getSavedGuestPostIds();
    if (!current.includes(postId)) {
      localStorage.setItem(GUEST_POSTS_KEY, JSON.stringify([postId, ...current].slice(0, 100)));
    }
  } catch {
    // Ignore storage errors
  }
}
