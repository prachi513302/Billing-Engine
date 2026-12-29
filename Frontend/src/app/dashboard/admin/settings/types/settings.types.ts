export interface AdminProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  profilePhotoUrl: string | null;
  accountType: string;
  role: string;
  updatedAt: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export interface SettingsToast {
  type: 'success' | 'error';
  message: string;
}

export const ALLOWED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
];

export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const API_ORIGIN = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/api(\/v\d+)?\/?$/, '');

export function resolveUploadUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return `${API_ORIGIN}${normalized}`;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Please select a valid PNG, JPEG, WebP, or GIF image.';
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'Image size must be 2 MB or smaller.';
  }
  return null;
}
