import { test, expect } from '@playwright/test';

// The API is mocked, so these tests never reach the real server.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/announcements', (route) => route.fulfill({ json: { announcements: [] } }));
  await page.route('**/api/payments/prices', (route) => route.fulfill({ json: { prices: {}, athMovil: false } }));
});

test('login errors are in Spanish', async ({ page }) => {
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({ status: 401, json: { success: false, message: 'Invalid credentials' } }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByText('Usuario o contraseña incorrectos.')).toBeVisible();
});

test('logging in, the admin page and logging out are in Spanish', async ({ page }) => {
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({ json: { success: true, token: 't', username: 'ana', is_admin: true } }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeVisible();
  await dialog.getByLabel('Usuario').fill('ana');
  await dialog.getByLabel('Contraseña').fill('x');
  await dialog.getByRole('button', { name: 'Iniciar sesión' }).click();

  await expect(page.getByText('Hola, ana')).toBeVisible();
  await page.getByRole('link', { name: 'Admin' }).click();
  await expect(page.getByText('Administración de productos')).toBeVisible();
  await expect(page.getByLabel('Precio')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Crear producto' })).toBeVisible();

  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
});

test('the footer has the registration and the date of the last update', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer).toContainText('Comercio registrado: 0186581-0011, válido hasta el 31 de mayo de 2028');
  await expect(footer).toContainText(/Última actualización: \d{1,2} de [a-z]+ de \d{4}/);
});
