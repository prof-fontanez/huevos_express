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
    orders: [] as any[],
    orderStatus: 201,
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
  await page.route('**/api/orders', (route) => {
    api.orders.push(route.request().postDataJSON());
    return api.orderStatus === 201
      ? route.fulfill({ status: 201, json: {} })
      : route.fulfill({ status: api.orderStatus, json: { message: 'El servidor explica el problema.' } });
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
  expect(api.orders).toHaveLength(0);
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

test('pay on delivery sends the order with the total', async ({ page }) => {
  const api = await mockApi(page);
  await fillOrder(page);
  await page.getByLabel('Pagar al recibir').check();
  await ordenar(page).click();
  await expect(page.getByText(CONFIRMATION)).toBeVisible();
  expect(api.created).toHaveLength(0);
  expect(api.orders).toHaveLength(1);
  expect(api.orders[0]).toMatchObject({ expectedTotal: 54, order: { name: 'Ana', business: 'Café', qty: '3', message: 'Mensaje de prueba' } });
  expect(api.orders[0].id).toMatch(/^[0-9a-f-]{36}$/);
});

test('an order that fails stays in the form, and trying again never sends it twice', async ({ page }) => {
  const api = await mockApi(page);
  api.orderStatus = 502;
  await fillOrder(page);
  await page.getByLabel('Pagar al recibir').check();
  await ordenar(page).click();
  await expect(page.getByText('El servidor explica el problema.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue('Ana');

  api.orderStatus = 201;
  await ordenar(page).click();
  await expect(page.getByText(CONFIRMATION)).toBeVisible();
  expect(api.orders[1].id).toBe(api.orders[0].id); // the server ignores the second one if it had the first
});

test('a different order gets another id', async ({ page }) => {
  const api = await mockApi(page);
  api.orderStatus = 502;
  await fillOrder(page);
  await page.getByLabel('Pagar al recibir').check();
  await ordenar(page).click();
  await expect.poll(() => api.orders.length).toBe(1);
  await page.getByLabel('Pueblo').fill('Cayey');
  await ordenar(page).click();
  await expect.poll(() => api.orders.length).toBe(2);
  expect(api.orders[1].id).not.toBe(api.orders[0].id);
});

test('without a connection, the order stays in the form', async ({ page }) => {
  await mockApi(page);
  await page.route('**/api/orders', (route) => route.abort());
  await fillOrder(page);
  await page.getByLabel('Pagar al recibir').check();
  await ordenar(page).click();
  await expect(page.getByText('Error de conexión. Intente de nuevo o llámenos.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue('Ana');
});

test('a home order needs no business', async ({ page }) => {
  const api = await mockApi(page);
  await fillOrder(page);
  await page.getByLabel('Nombre del negocio').fill('');
  await page.getByLabel('Pagar al recibir').check();
  await ordenar(page).click();
  await expect(page.getByText(CONFIRMATION)).toBeVisible();
  expect(api.orders[0].order.business).toBe('');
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
  expect(api.orders).toHaveLength(0);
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
    expect(api.orders).toHaveLength(0);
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
