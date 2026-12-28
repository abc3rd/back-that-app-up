import { sovereign } from '@/api/sovereignClient';

// Local captures live in IndexedDB. To read one back as text we upload it to
// private storage, sign it briefly, and let the backend run speech-to-text.
export async function transcribeLocalRecording(rec) {
  const file = new File([rec.blob], rec.name || `${rec.id}.wav`, { type: 'audio/wav' });
  const { file_uri } = await sovereign.integrations.Core.UploadPrivateFile({ file });
  const { signed_url } = await sovereign.integrations.Core.CreateFileSignedUrl({ file_uri, expires_in: 900 });
  const res = await sovereign.functions.invoke('transcribeRecording', { audioUrl: signed_url });
  if (res.data?.error) throw new Error(res.data.error);
  return res.data?.transcript || '';
}