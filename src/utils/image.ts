import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../lib/firebase';

export async function compressImageFile(
  file: File,
  maxWidth = 1080,
  quality = 0.78
): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File yang dipilih harus berupa gambar (JPG, PNG, atau WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Gambar tidak valid atau rusak.'));
    image.src = dataUrl;
  });

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetWidth = Math.round(img.width * scale);
  const targetHeight = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Perangkat tidak mendukung pemrosesan gambar.');
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/jpeg', quality);
  });

  if (!blob) {
    throw new Error('Gagal mengompresi gambar.');
  }
  return blob;
}

export async function uploadPostImage(
  userId: string,
  postId: string,
  file: File
): Promise<string> {
  const compressed = await compressImageFile(file, 1080, 0.78);
  const filePath = `posts/${userId}/${postId}/photo_${Date.now()}.jpg`;
  const storageRef = ref(storage, filePath);
  await uploadBytes(storageRef, compressed, { contentType: 'image/jpeg' });
  return getDownloadURL(storageRef);
}

export async function uploadProfilePhoto(userId: string, file: File): Promise<string> {
  const compressed = await compressImageFile(file, 512, 0.8);
  const filePath = `profiles/${userId}/avatar_${Date.now()}.jpg`;
  const storageRef = ref(storage, filePath);
  await uploadBytes(storageRef, compressed, { contentType: 'image/jpeg' });
  return getDownloadURL(storageRef);
}
