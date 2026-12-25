import { test, expect } from '@playwright/test';

// The API is mocked, so these tests never reach the real server.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 500, json: {} }));
  await page.clock.install();
});

for (const [path, title, first, total, seconds] of [
  ['/history', 'Mi Historia', /^Un paramédico con uniforme/, 10, 5],
  ['/heroes', 'Mis Héroes', /^Una mujer y dos hombres con gorra/, 10, 3],
] as const) {
  test(`${title} moves on every ${seconds} seconds, and pauses under the mouse`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByText(`1 / ${total}`)).toBeVisible();

    await page.getByRole('img', { name: first }).hover();
    await page.clock.runFor(20000);
    await expect(page.getByText(`1 / ${total}`)).toBeVisible();

    await page.mouse.move(0, 0);
    await page.clock.runFor(seconds * 1000 + 900); // 800 ms to fade out
    await expect(page.getByText(`2 / ${total}`)).toBeVisible();
    await page.clock.runFor(seconds * 1000);
    await expect(page.getByText(`3 / ${total}`)).toBeVisible();
  });
}
