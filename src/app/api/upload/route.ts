import { POST as admissionUploadPOST } from '@/app/api/admissions/upload/route';

export const dynamic = 'force-dynamic';

// Delegate legacy /api/upload requests to the validated private-bucket uploader.
export async function POST(request: Request) {
  const formData = await request.formData();
  const folder = String(formData.get('folder') || '').toLowerCase();
  if (!formData.get('kind')) {
    formData.set('kind', folder.includes('photo') || folder.includes('profile') || folder.includes('avatar') ? 'photo' : 'document');
  }
  const forwarded = new Request(request.url, {
    method: 'POST',
    headers: request.headers,
    body: formData,
  });
  return admissionUploadPOST(forwarded);
}
