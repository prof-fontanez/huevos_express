import { test, expect } from '@playwright/test';

// Google Places charges per call. The API is mocked, so these tests make none.
let calls: number;
let status: number;

test.beforeEach(async ({ page }) => {
  calls = 0;
  status = 200;
  await page.route('**/api/**', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/payments/prices', (route) => route.fulfill({ json: { prices: {}, athMovil: false } }));
  await page.route('**/business', (route) => {
    calls += 1;
    return route.fulfill({ status, json: {
      businessHours: [{ days: 'miércoles', hours: '4:00 PM–6:00 PM' }], reviews: [], rating: 4.5, totalReviews: 15,
    } });
  });
});

test('only the product page asks Google, once per visit', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('contentinfo')).toContainText('Carretera 867 Km. 4.2, Ingenio');
  await expect(page.getByRole('contentinfo')).toContainText('Toa Baja, Puerto Rico 00949');
  await page.getByRole('link', { name: 'Calendario' }).click();
  await expect(page.getByText('No hay actividades programadas')).toBeVisible();
  expect(calls).toBe(0);

  await page.getByRole('link', { name: 'Producto' }).click();
  await expect(page.getByText('4:00 PM–6:00 PM')).toBeVisible();
  const afterFirstView = calls; // React repeats effects in development
  await page.getByRole('link', { name: 'Inicio' }).click();
  await page.getByRole('link', { name: 'Producto' }).click();
  await expect(page.getByText('4:00 PM–6:00 PM')).toBeVisible();
  expect(calls).toBe(afterFirstView);
});

test('says so when the information is not available', async ({ page }) => {
  status = 500;
  await page.goto('/product');
  await expect(page.getByText('La información del negocio no está disponible en este momento.')).toBeVisible();
});
