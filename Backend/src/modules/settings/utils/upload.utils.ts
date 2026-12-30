import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { BadRequestError } from '../../../utils/app-error';

export const UPLOADS_ROOT_DIR = path.resolve(process.cwd(), 'uploads');
export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * Verifies actual file magic bytes so renamed non-image files cannot bypass MIME checks.
 */
function hasValidImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;

  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimeType === 'image/gif') {
    const sig = buffer.subarray(0, 6).toString('ascii');
    return sig === 'GIF87a' || sig === 'GIF89a';
  }

  if (mimeType === 'image/webp') {
    const riff = buffer.subarray(0, 4).toString('ascii');
    const webp = buffer.subarray(8, 12).toString('ascii');
    return riff === 'RIFF' && webp === 'WEBP';
  }

  return false;
}

export function createImageUploadMiddleware(fieldName: string) {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_IMAGE_SIZE_BYTES,
      files: 1,
    },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
        cb(
          new BadRequestError(
            'Only PNG, JPEG, WebP, or GIF image files are allowed.',
            'INVALID_FILE_TYPE',
          ),
        );
        return;
      }
      cb(null, true);
    },
  }).single(fieldName);
}

export function saveValidatedImage(
  file: Express.Multer.File,
  subfolder: 'profiles' | 'offerings',
): string {
  const ext = ALLOWED_MIME_TO_EXT[file.mimetype];
  if (!ext || !hasValidImageSignature(file.buffer, file.mimetype)) {
    throw new BadRequestError(
      'Uploaded file is not a valid PNG, JPEG, WebP, or GIF image.',
      'INVALID_IMAGE_FILE',
    );
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new BadRequestError(
      'Uploaded image exceeds the maximum allowed size of 2 MB.',
      'FILE_TOO_LARGE',
    );
  }

  const targetDir = path.join(UPLOADS_ROOT_DIR, subfolder);
  ensureDir(targetDir);

  const filename = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.join(targetDir, filename);
  fs.writeFileSync(targetPath, file.buffer);

  return `/uploads/${subfolder}/${filename}`;
}

/**
 * Safely deletes a previously uploaded local image file if it lives strictly under UPLOADS_ROOT_DIR.
 */
export function removeUploadedFileSafely(fileUrl: string | null | undefined): void {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) return;
  const relativePath = fileUrl.replace(/^\/uploads\//, '');
  const resolved = path.resolve(UPLOADS_ROOT_DIR, relativePath);

  // Prevent path traversal outside UPLOADS_ROOT_DIR
  if (!resolved.startsWith(UPLOADS_ROOT_DIR + path.sep)) return;

  try {
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch {
    // Best-effort cleanup; never break update flow for stale file unlink failure
  }
}
