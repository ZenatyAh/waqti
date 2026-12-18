const fs = require('node:fs');
module.exports = async function isolatedApp(browser) {
  const context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'America/New_York' });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url()),
      name = url.pathname.slice(1) || 'index.html';
    if (
      url.host === 'waqti.test' &&
      ([
        'index.html',
        'engine.js',
        'workspace.js',
        'timeline.js',
        'planner.js',
        'views.js',
        'sync.js',
        'config.js',
        'design.css',
      ].includes(name) ||
        /^fonts\/[\w.-]+$/.test(name))
    )
      return route.fulfill({
        contentType: name.endsWith('html')
          ? 'text/html'
          : name.endsWith('css')
            ? 'text/css'
            : name.endsWith('woff2')
              ? 'font/woff2'
              : 'text/javascript',
        body: name === 'config.js' ? '' : fs.readFileSync(name),
      });
    if (url.host === 'api.aladhan.com')
      return route.fulfill({
        json: {
          code: 200,
          data: Array.from({ length: 31 }, (_, i) => ({
            date: { gregorian: { day: i + 1 } },
            timings: {
              Fajr: '05:00',
              Sunrise: '06:00',
              Dhuhr: '12:00',
              Asr: '15:00',
              Maghrib: '18:00',
              Isha: '20:00',
            },
          })),
        },
      });
    return route.abort();
  });
  const p = await context.newPage(),
    errors = [];
  p.on('pageerror', (err) => {
    errors.push(err.message);
    console.log(err.stack);
  });
  p.on('dialog', (d) => d.accept());
  p.setDefaultTimeout(3000);
  await p.clock.setFixedTime(new Date('2026-12-16T17:00:00Z'));
  await p.goto('https://waqti.test/');
  await p.waitForTimeout(200);
  return { context, p, errors };
};
