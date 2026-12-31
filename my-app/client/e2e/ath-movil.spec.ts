import { test, expect, Page } from '@playwright/test';

// Every request that could charge, email or text someone is mocked, so these
// tests are safe to run anywhere.

const PAYMENT_ID = 'test-payment';
const CONFIRMATION = /Muchas gracias por su encargo/;
const prices = { Platos: 18, Caja: 200, alta: 20 };

async function mockApi(page: Page, { athMovil = true, available = true } = {}) {
  const api = {
    status: 'OPEN',
    cancelled: false,
    createStatus: 201,
    created: [] as any[],
    emails: [] as any[],
    alerts: 0,
    failed: [] as unknown[],
    emailDown: false,
  };

  await page.route('**/api/payments/prices', (route) =>
    available ? route.fulfill({ json: { prices, athMovil } }) : route.fulfill({ status: 500, json: {} }));
  await page.route('**/api/payments/ath-movil', (route) => {
    const body = route.request().postDataJSON();
    api.created.push(body);
    return route.fulfill(api.createStatus === 201
      ? { status: 201, json: { id: PAYMENT_ID, total: body.expectedTotal } }
      : { status: api.createStatus, json: { message: 'No se pudo iniciar el pago.' } });
  });
  await page.route(`**/api/payments/ath-movil/${PAYMENT_ID}`, (route) =>
    route.fulfill({ json: { status: api.status, total: 54, referenceNumber: api.status === 'COMPLETED' ? 'ref-1' : null } }));
  await page.route(`**/api/payments/ath-movil/${PAYMENT_ID}/cancel`, (route) => {
    api.cancelled = true;
    return route.fulfill({ json: { status: 'CANCELLED' } });
  });
  await page.route('**/api/notify-order', (route) => {
    api.alerts += 1;
    return route.fulfill({ json: { results: [] } });
  });
  await page.route('**/api/notify-order/failed', (route) => {
    api.failed.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  await page.route('https://api.emailjs.com/**', (route) => {
    if (api.emailDown) return route.fulfill({ status: 500, body: 'Error' });
    api.emails.push(route.request().postDataJSON().template_params);
    return route.fulfill({ body: 'OK' });
  });
  return api;
}

const ordenar = (page: Page) => page.getByRole('button', { name: 'ORDENAR' });
const waitingDialog = (page: Page) => page.getByRole('dialog', { name: 'Pago con ATH Móvil' });

async function fillOrder(page: Page) {
  await page.goto('/product');
  await page.getByRole('button', { name: 'FORMA DE PEDIDO' }).click();
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Ana');
  await page.getByLabel('Nombre del negocio').fill('Café');
  await page.getByLabel('Dirección').fill('Calle 1');
  await page.getByLabel('Pueblo').fill('Cidra');
  await page.getByLabel('Código Postal').fill('00739');
  await page.getByLabel(/^Teléfono\s*\*?$/).fill('(787) 123-4567');
  await page.getByLabel('Correo electrónico').fill('ana@example.com');
  await page.getByLabel('Mensaje (opcional)').fill('Mensaje de prueba');
}

test('pays with ATH Móvil and leaves the email and text to the server', async ({ page }) => {
  const api = await mockApi(page);
  await fillOrder(page);
  await page.getByLabel('ATH Móvil', { exact: true }).check();
  await ordenar(page).click();

  await expect(waitingDialog(page)).toContainText('$54.00');
  expect(api.created[0]).toMatchObject({ athPhone: '(787) 123-4567', expectedTotal: 54 });

  api.status = 'COMPLETED';
  await expect(page.getByText(CONFIRMATION)).toBeVisible();
  expect(api.emails).toHaveLength(0);
  expect(api.alerts).toBe(0);
});

test('high priority adds one charge per order', async ({ page }) => {
  await mockApi(page);
  await fillOrder(page);
  await expect(page.getByText('Total: $54.00')).toBeVisible();
  await page.getByLabel('Alta', { exact: true }).check();
  await expect(page.getByText('Total: $74.00')).toBeVisible();
});

test('ATH Móvil is the default', async ({ page }) => {
  await mockApi(page);
  await fillOrder(page);
  await expect(page.getByLabel('ATH Móvil', { exact: true })).toBeChecked();
});

test('pay on delivery emails the order with the total', async ({ page }) => {
  const api = await mockApi(page);
  await fillOrder(page);
  await page.getByLabel('Pagar al recibir').check();
  await ordenar(page).click();
  await expect(page.getByText(CONFIRMATION)).toBeVisible();
  expect(api.created).toHaveLength(0);
  expect(api.emails[0].business).toBe('Café');
  expect(api.emails[0].message).toBe('Mensaje de prueba\nTotal: $54.00\nPago: al recibir');
  await expect.poll(() => api.alerts).toBe(1);
});

test('an order that cannot be emailed is reported, and stays in the form', async ({ page }) => {
  const api = await mockApi(page);
  api.emailDown = true;
  page.on('dialog', (dialog) => dialog.accept());
  await fillOrder(page);
  await page.getByLabel('Pagar al recibir').check();
  await ordenar(page).click();
  await expect.poll(() => api.failed).toEqual([{ name: 'Ana', phone: '(787) 123-4567', email: 'ana@example.com' }]);
  await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue('Ana');
  expect(api.alerts).toBe(0);
});

test('a home order needs no business, and the map link has the address', async ({ page }) => {
  const api = await mockApi(page);
  await fillOrder(page);
  await page.getByLabel('Nombre del negocio').fill('');
  await page.getByLabel('Pagar al recibir').check();
  await ordenar(page).click();
  await expect(page.getByText(CONFIRMATION)).toBeVisible();
  expect(api.emails[0].business).toBe('N/A');
  expect(new URL(api.emails[0].googleMapsLink).searchParams.get('q')).toBe('Calle 1, Cidra, PR 00739');
});

test('a reload while waiting does not lose the payment', async ({ page }) => {
  const api = await mockApi(page);
  await fillOrder(page);
  await page.getByLabel('ATH Móvil', { exact: true }).check();
  await ordenar(page).click();
  await expect(waitingDialog(page)).toBeVisible();
  await page.reload();
  await expect(waitingDialog(page)).toBeVisible();
  api.status = 'COMPLETED';
  await expect(page.getByText(CONFIRMATION)).toBeVisible();
});

test('cancelling returns to the filled form', async ({ page }) => {
  const api = await mockApi(page);
  await fillOrder(page);
  await page.getByLabel('ATH Móvil', { exact: true }).check();
  await ordenar(page).click();
  await page.getByRole('button', { name: 'Cancelar pago' }).click();
  await expect(waitingDialog(page)).toBeHidden();
  expect(api.cancelled).toBe(true);
  await expect(page.getByLabel('Dirección')).toHaveValue('Calle 1');
  expect(api.emails).toHaveLength(0);
});

for (const [status, text] of [
  ['CANCELLED', 'No se le cobró'],
  ['FAILED', 'no pudo procesar'],
  ['REVIEW', 'No pague otra vez'],
]) {
  test(`explains a ${status} payment`, async ({ page }) => {
    const api = await mockApi(page);
    api.status = status;
    await fillOrder(page);
    await page.getByLabel('ATH Móvil', { exact: true }).check();
    await ordenar(page).click();
    await expect(waitingDialog(page)).toContainText(text);
    expect(api.emails).toHaveLength(0);
  });
}

test('shows why a payment could not start', async ({ page }) => {
  const api = await mockApi(page);
  api.createStatus = 502;
  await fillOrder(page);
  await page.getByLabel('ATH Móvil', { exact: true }).check();
  await ordenar(page).click();
  await expect(page.getByText('No se pudo iniciar el pago.')).toBeVisible();
  await expect(ordenar(page)).toBeEnabled();
});

test('checks the ATH Móvil phone', async ({ page }) => {
  const api = await mockApi(page);
  await fillOrder(page);
  await page.getByLabel('ATH Móvil', { exact: true }).check();
  await page.getByLabel('Teléfono de ATH Móvil').fill('123');
  await ordenar(page).click();
  await expect(page.getByText('Teléfono inválido')).toBeVisible();
  expect(api.created).toHaveLength(0);
});

test('hides ATH Móvil when it is not set up', async ({ page }) => {
  await mockApi(page, { athMovil: false });
  await fillOrder(page);
  await expect(page.getByText('Total: $54.00')).toBeVisible();
  await expect(page.getByText('Método de pago')).toBeHidden();
});

test('still takes orders when prices are not available', async ({ page }) => {
  await mockApi(page, { available: false });
  await fillOrder(page);
  await expect(page.getByText('Método de pago')).toBeHidden();
  await ordenar(page).click();
  await expect(page.getByText(CONFIRMATION)).toBeVisible();
});
