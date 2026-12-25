import { test, expect } from '@playwright/test';

// The API is mocked, so these tests never reach the real server.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 500, json: {} }));
});

test('an unknown address explains itself and leads home', async ({ page }) => {
  await page.goto('/no-existe');
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Producto' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');

  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Hacer un pedido' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});

test('the old calendar address still works', async ({ page }) => {
  await page.goto('/activities');
  await expect(page).toHaveURL('/calendar');
  await expect(page.getByRole('link', { name: 'Calendario' })).toHaveAttribute('aria-current', 'page');
});
