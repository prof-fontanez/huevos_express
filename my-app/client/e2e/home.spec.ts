import { test, expect } from '@playwright/test';

// The API is mocked, so these tests never reach the real server.
const PRICES_URL = '**/api/products/products-with-price';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 500, json: {} }));
});

test('homepage shows prices and opens the order form', async ({ page }) => {
  await page.route(PRICES_URL, (route) =>
    route.fulfill({ json: [{ id: 1, title: 'Cartón de 30 huevos', price: '$13' }] }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.getByText('Cartón de 30 huevos: $13')).toBeVisible();
  const order = page.getByRole('button', { name: 'Hacer un pedido' });
  await expect(order).toBeInViewport({ ratio: 1 }); // no scrolling on a phone
  await order.click();
  await expect(page.getByRole('button', { name: 'Ordenar', exact: true })).toBeVisible();
});

test('customers can still order when prices are not available', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Hacer un pedido' }).click();
  await expect(page.getByRole('button', { name: 'Ordenar', exact: true })).toBeVisible();
});

test('homepage keeps the story', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mi Historia' })).toBeVisible();
});
