// Reads a tabtango QR code with the camera, where the browser can detect QR codes. Most people
// simply point their phone camera at the code, which opens the app with the words filled in.

import { wordsFromLink } from '../core/words.js?v=236806b4a3';

export async function scanWords(t) {
  const dialog = document.getElementById('scan-dialog');
  const video = dialog.querySelector('video');
  const status = dialog.querySelector('.scan-status');
  status.textContent = t('scan.point');
  let stream = null;
  let stop = false;
  let found = null;
  const closed = new Promise((r) => dialog.addEventListener('close', r, { once: true })).then(() => (stop = true));
  dialog.showModal();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    video.srcObject = stream;
    await video.play();
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    while (!stop && !found) {
      try {
        for (const c of await detector.detect(video)) {
          const words = wordsFromLink(c.rawValue);
          if (words?.length === 6) found = words;
          else status.textContent = t('scan.notours');
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 200));
    }
  } catch (err) {
    status.textContent = t('scan.nocamera', { error: err.name || err.message });
    await closed;
  } finally {
    stream?.getTracks().forEach((tr) => tr.stop());
    video.srcObject = null;
    if (dialog.open) dialog.close();
  }
  return found;
}
