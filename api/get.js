const OK = /^(maps\.app\.goo\.gl|goo\.gl|(www\.|maps\.|consent\.)?google\.[a-z.]{2,6})$/;
// Any Google image server (lh3, lh5, gz0, ...), skipping profile pictures (/a/, /a-/)
const MEDIA = /https:\/\/[a-z0-9]+\.(?:googleusercontent|ggpht)\.com\/(?!a\/|a-\/)(?:[\w-]+\/)?[\w-]{20,}/;

const decode = (s) => {
  for (let i = 0; i < 3; i++) {
    try { s = decodeURIComponent(s); } catch { break; }
  }
  return s;
};

const isVideo = async (u) => {
  try {
    const r = await fetch(u, { headers: { Range: 'bytes=0-0' } });
    await r.body?.cancel();
    return r.ok && (r.headers.get('content-type') || '').startsWith('video/');
  } catch {
    return false;
  }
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
      if (!next) {
        const html = (await r.text()).replace(/\\u003d/g, '=').replace(/\\?\/|\\u002f/gi, '/');
        found = decode(html).match(MEDIA)?.[0];
        break;
      }
      url = new URL(next, url);
    }
    if (!found) return res.status(404).json({ error: 'No photo or video found in: ' + url.href });

    let video = null;
    for (const suffix of ['=dv', '=m37', '=m22', '=m18']) {
      if (await isVideo(found + suffix)) { video = suffix; break; }
    }
    res.status(200).json({
      type: video ? 'video' : 'photo',
      preview: found + '=w800',
      download: found + (video || '=s0-d'),
    });
  } catch {
    res.status(400).json({ error: 'That link didn’t work. Paste a Google Maps share link.' });
  }
}
