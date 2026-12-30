const OK = /^(maps\.app\.goo\.gl|goo\.gl|(www\.|maps\.|consent\.)?google\.[a-z.]{2,6})$/;
const MEDIA = /https:\/\/lh\d\.googleusercontent\.com\/(?:p|gps-cs|gps-cs-s|geougc-cs|grass-cs)\/[\w-]+/;

const decode = (s) => {
  for (let i = 0; i < 3; i++) {
    try { s = decodeURIComponent(s); } catch { break; }
  }
  return s;
};

export default async function handler(req, res) {
  try {
    let url = new URL(String(req.query.url || ''));
    let found = null;
    for (let i = 0; i < 6 && !found; i++) {
      if (url.protocol !== 'https:' || !OK.test(url.hostname)) break;
      found = decode(url.href).match(MEDIA)?.[0];
      if (found) break;
      const r = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0' } });
      const next = r.headers.get('location');
      if (!next) break;
      url = new URL(next, url);
    }
    if (!found) return res.status(404).json({ error: 'No photo or video found. Share a single photo or video, not the whole place.' });

    const v = await fetch(found + '=dv', { method: 'HEAD' });
    const video = v.ok && (v.headers.get('content-type') || '').startsWith('video/');
    res.status(200).json({
      type: video ? 'video' : 'photo',
      preview: found + '=w800',
      download: found + (video ? '=dv' : '=s0-d'),
    });
  } catch {
    res.status(400).json({ error: 'That link didn’t work. Paste a Google Maps share link.' });
  }
}
