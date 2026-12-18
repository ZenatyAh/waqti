const V = 'waqti-v9';
const FONTS = V + '-fonts';
const SHELL = ['./', './index.html', './engine.js', './planner.js', './views.js', './sync.js', './workspace.js', './timeline.js', './design.css', './fonts/inter.woff2', './fonts/plex-400.woff2', './fonts/plex-500.woff2', './fonts/plex-600.woff2', './fonts/plex-700.woff2', './fonts/plex-LICENSE', './fonts/inter-LICENSE', './manifest.webmanifest', './config.js', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('waqti-') && k !== V && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // ملفات التطبيق: من الكاش فورًا مع تحديثها في الخلفية
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(hit => {
        const net = fetch(req).then(res => {
          if (res && res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  // الخطوط ومكتبة Supabase: تُحفظ بعد أول تحميل لتعمل بدون إنترنت
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(
      caches.open(FONTS).then(async c => {
        const hit = await c.match(req);
        if (hit) return hit;
        try { const res = await fetch(req); c.put(req, res.clone()); return res; }
        catch (err) { return hit || Response.error(); }
      })
    );
  }
  // باقي الطلبات (مثل مواقيت الصلاة) تمر مباشرة؛ التطبيق يحفظ بياناتها بنفسه
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      if (list.length) return list[0].focus();
      return self.clients.openWindow('./');
    })
  );
});
