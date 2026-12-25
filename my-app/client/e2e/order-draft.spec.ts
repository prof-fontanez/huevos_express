import { test, expect, Page } from '@playwright/test';

// Everything that could charge, email or text someone is mocked.
let releaseEmail: () => void;
let emails: number;

test.beforeEach(async ({ page }) => {
  emails = 0;
  const released = new Promise<void>((resolve) => { releaseEmail = resolve; });
  await page.route('**/api/**', (route) => route.fulfill({ status: 500, json: {} }));
  await page.route('**/api/payments/prices', (route) =>
    route.fulfill({ json: { prices: { Platos: 12, Caja: 140, alta: 20 }, athMovil: true } }));
  await page.route('https://api.emailjs.com/**', async (route) => {
    emails += 1;
    await released;
    await route.fulfill({ body: 'OK' });
  });
  await page.goto('/product');
});

const ordenar = (page: Page) => page.getByRole('button', { name: 'Ordenar', exact: true });
const nombre = (page: Page) => page.getByRole('textbox', { name: 'Nombre', exact: true });
const athPhone = (page: Page) => page.getByLabel('Teléfono de ATH Móvil');
const open = (page: Page) => page.getByRole('button', { name: /Forma de pedido|Hacer un pedido/ }).click();
const clickOutside = (page: Page) => page.mouse.click(5, 5);

async function fillSome(page: Page) {
  await open(page);
  await nombre(page).fill('Ana');
  await page.getByLabel('Pueblo').fill('Cidra');
  await page.getByRole('radio', { name: 'Alta' }).check();
  await athPhone(page).fill('7871234567');
}

async function expectKept(page: Page) {
  await expect(nombre(page)).toHaveValue('Ana');
  await expect(page.getByLabel('Pueblo')).toHaveValue('Cidra');
  await expect(page.getByRole('radio', { name: 'Alta' })).toBeChecked();
  await expect(athPhone(page)).toHaveValue('7871234567');
}

async function expectEmpty(page: Page) {
  await expect(nombre(page)).toHaveValue('');
  await expect(page.getByLabel('Pueblo')).toHaveValue('');
  await expect(page.getByRole('radio', { name: 'Normal' })).toBeChecked();
  await expect(athPhone(page)).toHaveValue('');
}

for (const [how, close] of [
  ['Esc', (page: Page) => page.keyboard.press('Escape')],
  ['clicking outside', clickOutside],
] as const) {
  test(`${how} keeps the order`, async ({ page }) => {
    await fillSome(page);
    await close(page);
    await expect(ordenar(page)).toBeHidden();
    await open(page);
    await expectKept(page);
  });
}

test('the order is still there on another page', async ({ page }) => {
  await fillSome(page);
  await clickOutside(page);
  await page.getByRole('link', { name: 'Inicio' }).click();
  await open(page);
  await expectKept(page);
});

test('Cancelar clears the order', async ({ page }) => {
  await fillSome(page);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await open(page);
  await expectEmpty(page);
});

test('refreshing clears the order', async ({ page }) => {
  await fillSome(page);
  await page.reload();
  await open(page);
  await expectEmpty(page);
});

test('the form stays open while sending, and is empty afterwards', async ({ page }) => {
  await fillSome(page);
  await page.getByLabel('Dirección').fill('Calle 1');
  await page.getByLabel('Código Postal').fill('00739');
  await page.getByLabel(/^Teléfono\s*\*?$/).fill('7871234567');
  await page.getByLabel('Correo electrónico').fill('ana@example.com');
  await page.getByLabel('Pagar al recibir').check();
  await ordenar(page).click();
  await expect.poll(() => emails).toBe(1);

  await page.keyboard.press('Escape');
  await clickOutside(page);
  await expect(ordenar(page)).toBeVisible();

  releaseEmail();
  await expect(page.getByText(/Muchas gracias por su encargo/)).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await open(page);
  await expectEmpty(page);
  expect(emails).toBe(1);
});
