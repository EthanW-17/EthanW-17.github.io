// With playwright and pngjs installed, serve the repo over HTTP and run
// node tests/portfolio.cjs http://127.0.0.1:3000/
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { PNG } = require('pngjs');

async function check(viewport, args) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args });
  try {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(process.argv[2] || 'http://127.0.0.1:3000/', {waitUntil: 'domcontentloaded'});
    const canvas = page.locator('#hero-stage canvas');
    await canvas.waitFor({timeout: 8000});

    // Loading the two modules separately matters. A failed first frame can
    // leave a visible canvas, animated orbit and working controls on screen.
    async function picture() {
      const {data} = PNG.sync.read(await canvas.screenshot());
      assert.deepEqual(errors, []);
      let bright = 0;
      for (let i = 2; i < data.length; i += 4) if (data[i] > 160) bright++;
      assert(bright > 0.005 * data.length / 4, 'Sculpture was not painted');
      return data;
    }

    const before = await picture();
    await page.locator('#hero [data-step="1"]').click();
    const after = await picture();
    let changed = 0;
    for (let i = 2; i < before.length; i += 4) {
      if (Math.abs(before[i] - after[i]) > 50) changed++;
    }
    assert(changed > 0.02 * before.length / 4, 'Switching forms left the picture unchanged');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
    console.log('Sculpture renders and changes at', viewport.width, 'px');
  } finally {
    await browser.close();
  }
}

(async () => {
  await check({width: 1440, height: 900}, []);
  await check({width: 390, height: 844}, ['--disable-webgl']);
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
