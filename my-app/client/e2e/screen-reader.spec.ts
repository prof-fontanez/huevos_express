import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Checks what a screen reader gets: names, roles, focus and announcements.
// Everything that could charge, email or text someone is mocked.
let announcements: string[];

test.beforeEach(async ({ page }) => {
  announcements = [];
  await page.route('**/api/**', (route) => route.fulfill({ json: [{
    id: 1, title: 'Cartón de 30 huevos', price: '$13', description: 'Precios pueden variar', image_url: 'products/carton30.jpg',
  }] }));
  await page.route('**/api/announcements', (route) => route.fulfill({ json: { announcements } }));
  await page.route('**/api/payments/prices', (route) =>
    route.fulfill({ json: { prices: { Platos: 12, Caja: 140, alta: 20 }, athMovil: true } }));
  await page.route('https://api.emailjs.com/**', (route) => route.fulfill({ body: 'OK' }));
});

// What axe, an accessibility checker, finds on the page
const problems = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`);

const openForm = async (page: Page) => {
  await page.goto('/product');
  await page.getByRole('button', { name: 'Forma de pedido' }).click();
  return page.getByRole('dialog', { name: 'Nueva Orden' });
};

for (const [path, heading, title] of [
  ['/', 'Huevos frescos del país', 'Huevos Express PR'],
  ['/product', 'Productos', 'Productos | Huevos Express PR'],
  ['/history', 'Mi Historia', 'Mi Historia | Huevos Express PR'],
  ['/heroes', 'Mis Héroes', 'Mis Héroes | Huevos Express PR'],
  ['/calendar', 'Calendario', 'Calendario | Huevos Express PR'],
  ['/privacidad', 'Política de privacidad', 'Política de privacidad | Huevos Express PR'],
  ['/no-existe', 'Página no encontrada', 'Página no encontrada | Huevos Express PR'],
] as const) {
  test(`${path} has one main heading, its own title and no axe problems`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page).toHaveTitle(title);
    expect(await problems(page)).toEqual([]);
  });
}

test('the menu says which page is open, and changing pages moves to its title', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'Principal' });
  await expect(menu.getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
  await menu.getByRole('link', { name: 'Calendario' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Calendario' })).toBeFocused();
  await expect(menu.getByRole('link', { name: 'Calendario' })).toHaveAttribute('aria-current', 'page');
});

test('the first Tab offers to skip to the content', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

test('ordering with a problem goes to the first field that has one', async ({ page }) => {
  const form = await openForm(page);
  await form.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Ana');
  await form.getByRole('button', { name: 'Ordenar' }).click();
  const address = form.getByRole('textbox', { name: 'Dirección' });
  await expect(address).toBeFocused();
  await expect(address).toHaveAccessibleDescription('Requerido');
  expect(await problems(page)).toEqual([]);
});

test('the order form names its options and announces the total', async ({ page }) => {
  const form = await openForm(page);
  const priority = form.getByRole('radiogroup', { name: 'Prioridad' });
  await expect(form.getByRole('radiogroup', { name: 'Método de pago' })).toBeVisible();
  await expect(form.getByRole('button', { name: /Alta: 1 día hábil/ })).toBeVisible();
  const total = form.getByRole('status').filter({ hasText: 'Total' });
  await expect(total).toHaveText('Total: $36.00');
  await priority.getByRole('radio', { name: 'Alta' }).check();
  await expect(total).toHaveText('Total: $56.00');
});

test('photos can be paused and changed with the keyboard', async ({ page }) => {
  await page.goto('/heroes');
  const photos = page.getByRole('group', { name: 'Mis Héroes' });
  await photos.getByRole('button', { name: 'pausar las fotos' }).press('Enter');
  await expect(photos.getByRole('button', { name: 'reanudar las fotos' })).toBeVisible();
  await photos.getByRole('button', { name: 'foto siguiente' }).press('Enter');
  await expect(photos.getByText('2 / 10')).toBeVisible();
  await photos.getByRole('button', { name: 'foto anterior' }).press('Enter');
  await expect(photos.getByText('1 / 10')).toBeVisible();
});

test('nothing moves for visitors who ask for less movement', async ({ page }) => {
  announcements = ['Hoy hay ofertas'];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/heroes');
  await expect(page.getByRole('region', { name: 'Anuncios' }).getByText('Hoy hay ofertas')).toBeInViewport();
  await page.clock.runFor(20000);
  await expect(page.getByText('1 / 10')).toBeVisible();
});

test('the certificate opens with the keyboard and returns to its link', async ({ page }) => {
  await page.goto('/');
  const link = page.getByRole('button', { name: /ver el certificado/ });
  await link.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Certificado de Registro de Comerciante' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(link).toBeFocused();
});
