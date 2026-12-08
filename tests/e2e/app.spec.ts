import { expect, test, type Locator } from '@playwright/test';

/**
 * Sets a range input's value and dispatches input/change events so React state updates.
 * @param locator Range input locator.
 * @param value Value to set.
 */
async function setRangeValue(locator: Locator, value: number): Promise<void> {
  await locator.evaluate((element, nextValue) => {
    const input = element as HTMLInputElement;
    const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    valueSetter?.call(input, String(nextValue));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

/**
 * End-to-end tests for the Loot & Lore treasure generator UI.
 * These tests validate core user flows without depending on random roll values.
 */
test.describe('Loot & Lore', () => {
  test('loads the generator with default controls', async ({ page }) => {
    await page.goto('./');

    await expect(page).toHaveTitle(/Loot & Lore/);
    await expect(page.getByRole('heading', { name: 'THE TREASURE VAULT' })).toBeVisible();
    await expect(page.getByLabel(/Challenge rating/)).toHaveValue('0');
    await expect(page.getByLabel('Treasure theme')).toBeVisible();
    await expect(page.getByRole('radio', { name: /Individual/i })).toBeChecked();
    await expect(page.getByRole('radio', { name: /Horde/i })).not.toBeChecked();
    await expect(page.getByRole('button', { name: /Generate treasure/i })).toBeEnabled();
    await expect(page.getByText('Your adventure', { exact: false })).toBeVisible();
    await expect(
      page.getByText('Generate treasure to see a clean, copyable list of coins, magic items, and objects.'),
    ).toBeVisible();
  });

  test('generates individual treasure and shows a final treasure list', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel(/Challenge rating/).fill('5');
    await page.getByLabel('Treasure theme').selectOption('arcana');
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    await expect(page.getByText('INDIVIDUAL TREASURE')).toBeVisible();
    await expect(page.getByText('CR 5')).toBeVisible();
    await expect(page.locator('.request-summary')).toContainText('arcana');
    await expect(page.getByText('individual', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Final treasure list' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Coins' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Magic items' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy treasure list' })).toBeEnabled();
  });

  test('generates horde treasure', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel(/Challenge rating/).fill('10');
    await page.getByRole('radio', { name: /Horde/i }).check();
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    await expect(page.getByText('TREASURE HOARD')).toBeVisible();
    await expect(page.getByText('CR 10')).toBeVisible();
    await expect(page.getByText('horde', { exact: true })).toBeVisible();
    await expect(page.getByText('MAGIC ITEMS', { exact: true })).toBeVisible();
  });

  test('shows a validation error for an invalid challenge rating', async ({ page }) => {
    await page.goto('./');
    const crInput = page.getByLabel(/Challenge rating/);
    await crInput.fill('31');
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    await expect(page.getByRole('alert')).toContainText(
      'Enter a whole number from 0 to 30, or 1/8, 1/4, or 1/2 (0.125, 0.25, 0.5).',
    );
    await expect(page.getByText('Your adventure', { exact: false })).toBeVisible();

    await crInput.fill('1/4');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('can replace coin value with themed objects and convert remaining coins', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel(/Challenge rating/).fill('12');
    await page.getByRole('radio', { name: /Horde/i }).check();
    await page.getByLabel('Replace part of the coin value with themed objects').check();
    await setRangeValue(page.locator('#replacement-percentage'), 50);
    await page.getByLabel('Convert remaining GP to other denominations').check();
    await setRangeValue(page.locator('#coin-conversion-percentage'), 50);
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    await expect(page.getByText(/OBJECTS REPLACE 50%/)).toBeVisible();
    await expect(page.getByText(/CONVERSION LIMIT 50%/)).toBeVisible();
    await expect(page.getByText('Converted coins')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Final treasure list' })).toBeVisible();
  });

  test('copies the final treasure list to the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./');
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    const copyButton = page.getByRole('button', { name: 'Copy treasure list' });
    await expect(copyButton).toBeEnabled();
    await copyButton.click();

    await expect(page.getByText('Treasure list copied.')).toBeVisible();

    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toContain('Coins');
    expect(clipboardText).toContain('Magic Items');
    expect(clipboardText).toMatch(/Objects|Gemstones|Trade Bars|Trade Goods|Art Objects/);
  });

  test('keeps object replacement controls disabled until enabled', async ({ page }) => {
    await page.goto('./');

    const replaceSlider = page.locator('#replacement-percentage');
    const convertSlider = page.locator('#coin-conversion-percentage');

    await expect(replaceSlider).toBeDisabled();
    await expect(convertSlider).toBeDisabled();

    await page.getByLabel('Replace part of the coin value with themed objects').check();
    await expect(replaceSlider).toBeEnabled();

    await page.getByLabel('Convert remaining GP to other denominations').check();
    await expect(convertSlider).toBeEnabled();
  });
});
