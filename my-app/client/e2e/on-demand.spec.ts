import { test, expect } from '@playwright/test';

// Pages load their code when they are opened

test('a page left open from an old version reloads to find the new files', async ({ page }) => {
  let missing = 1; // the old file is gone
  await page.route('**/pages/Activities*', (route) => (missing-- > 0 ? route.fulfill({ status: 404 }) : route.continue()));
  await page.goto('/');
  await page.getByRole('link', { name: 'Calendario' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible();
  expect(missing).toBeLessThan(0);
});

test('a file that is always missing shows the error page, without reloading forever', async ({ page }) => {
  let requests = 0;
  await page.route('**/pages/Activities*', (route) => {
    requests += 1;
    return route.fulfill({ status: 404 });
  });
  await page.goto('/calendar');
  await expect(page.getByText('Algo salió mal')).toBeVisible();
  const seen = requests;
  await page.waitForTimeout(1000);
  expect(requests).toBe(seen);
});

test('the map waits until the visitor gets to it', async ({ page }) => {
  let maps = 0;
  await page.route('**/maps.googleapis.com/**', (route) => {
    maps += 1;
    return route.abort();
  });
  await page.route('**/business', (route) => route.fulfill({
    json: { businessHours: [{ days: 'lunes', hours: 'Cerrado' }], coordinates: { lat: 18, lng: -66 } },
  }));
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('/product');
  await expect(page.getByText('lunes:')).toBeVisible();
  await page.waitForTimeout(500);
  expect(maps).toBe(0);
  await page.mouse.wheel(0, 5000);
  await expect.poll(() => maps).toBeGreaterThan(0);
});
