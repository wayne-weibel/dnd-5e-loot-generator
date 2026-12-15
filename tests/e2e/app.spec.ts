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
    await page.getByLabel(/Challenge rating/).fill('12');
    await page.getByRole('radio', { name: /Horde/i }).check();
    await page.getByLabel('Replace part of the coin value with themed objects').check();
    await setRangeValue(page.locator('#replacement-percentage'), 100);
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    const copyButton = page.getByRole('button', { name: 'Copy treasure list' });
    await expect(copyButton).toBeEnabled();
    await copyButton.click();

    await expect(page.getByText('Treasure list copied.')).toBeVisible();

    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toContain('Coins');
    expect(clipboardText).toContain('Magic Items');
    expect(clipboardText).toMatch(/Objects|Gemstones|Trade Bars|Trade Goods|Art Objects/);
    expect(clipboardText).not.toContain('loot-tooltip');
    // tooltip descriptions are UI-only and must not leak into copy text
    const tooltipTexts = await page.locator('.loot-tooltip-bubble').allTextContents();
    for (const t of tooltipTexts.map((s) => s.trim()).filter(Boolean)) {
      expect(clipboardText).not.toContain(t);
    }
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

  test('shows assigned spell description tooltip for a spell scroll and keeps visible spell note', async ({ page, request }) => {
    const items = (await (await request.get('items.json')).json()) as Array<{
      name: string;
      rarity: string;
      themes: string[];
      description?: string;
    }>;
    const spells = (await (await request.get('spells.json')).json()) as Array<{
      name: string;
      level: number;
      description: string;
    }>;

    const candidates = items.filter(
      (item) => item.rarity === 'common' && item.themes.includes('arcana'),
    );
    const scrollIndex = candidates.findIndex((item) => item.name === 'Spell Scroll (Cantrip)');
    expect(scrollIndex).toBeGreaterThanOrEqual(0);

    const cantrips = spells.filter((spell) => spell.level === 0);
    const expectedSpell = cantrips[Math.floor(0.5 * cantrips.length)];

    await page.goto('./');
    await expect(page.getByRole('button', { name: /Generate treasure/i })).toBeEnabled();
    await page.getByLabel(/Challenge rating/).fill('2');
    await page.getByRole('radio', { name: /Horde/i }).check();
    await page.getByLabel('Treasure theme').selectOption('arcana');

    await page.evaluate((queue) => {
      const originalRandom = Math.random;
      let index = 0;
      Math.random = () => (index < queue.length ? queue[index++] : originalRandom());
    }, [0.5, 0.5, 0.25, 0.5, (scrollIndex + 0.5) / candidates.length, 0.5]);

    await page.getByRole('button', { name: /Generate treasure/i }).click();

    const finalItems = page.locator('.final-output-group').filter({ hasText: 'Magic items' });
    await expect(finalItems).toContainText('Spell Scroll (Cantrip)');
    await expect(finalItems).toContainText(`Contains the spell ${expectedSpell.name}`);

    const trigger = finalItems.locator('.loot-tooltip-trigger', { hasText: 'Spell Scroll (Cantrip)' }).first();
    await expect(trigger).toBeVisible();
    await expect(trigger).not.toHaveAttribute('title', /.+/);
    const tooltipId = await trigger.getAttribute('aria-describedby');
    const tooltip = page.locator(`[id="${tooltipId}"]`);
    await trigger.hover();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText(expectedSpell.description);
    await expect(tooltip).not.toContainText(expectedSpell.name);
  });

  test('shows custom hover/focus tooltips for items/objects and uses spell description for scrolls (no native title)', async ({ page, request }) => {
    const items = (await (await request.get('items.json')).json()) as Array<{
      name: string;
      description?: string;
      link?: string;
    }>;
    const objects = (await (await request.get('objects.json')).json()) as Array<{
      name: string;
      description: string;
    }>;
    const spells = (await (await request.get('spells.json')).json()) as Array<{
      name: string;
      level: number;
      description: string;
    }>;
    const itemsByName = new Map(items.map((item) => [item.name, item]));
    const objectsByName = new Map(objects.map((object) => [object.name, object]));
    const spellDescriptionsByLevel = new Map<number, string[]>();
    for (const spell of spells) {
      const list = spellDescriptionsByLevel.get(spell.level) ?? [];
      list.push(spell.description);
      spellDescriptionsByLevel.set(spell.level, list);
    }

    await page.goto('./');
    await page.getByLabel(/Challenge rating/).fill('12');
    await page.getByRole('radio', { name: /Horde/i }).check();
    await page.getByLabel('Replace part of the coin value with themed objects').check();
    await setRangeValue(page.locator('#replacement-percentage'), 100);
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    const itemNames = page.locator('.final-output-group:has(#final-items-title) li .loot-tooltip-trigger');
    const itemCount = await itemNames.count();
    expect(itemCount).toBeGreaterThan(0);
    for (let i = 0; i < itemCount; i += 1) {
      const el = itemNames.nth(i);
      const name = ((await el.textContent()) ?? '').trim();
      const item = itemsByName.get(name);
      expect(item, `unknown magic item rendered: ${name}`).toBeTruthy();
      await expect(el).not.toHaveAttribute('title', /.+/);

      const scrollMatch = /^Spell Scroll \((Cantrip|Level (\d))\)$/.exec(name);
      if (scrollMatch) {
        const level = scrollMatch[1] === 'Cantrip' ? 0 : Number(scrollMatch[2]);
        const allowed = spellDescriptionsByLevel.get(level) ?? [];
        const tooltipId = await el.getAttribute('aria-describedby');
        expect(tooltipId).toBeTruthy();
        const tooltip = page.locator(`[id="${tooltipId}"]`);
        await el.hover();
        await expect(tooltip).toBeVisible();
        const text = ((await tooltip.textContent()) ?? '').trim();
        expect(allowed).toContain(text);
        if (item?.description) {
          expect(text).not.toBe(item.description);
        }
      } else if (item?.description) {
        const tooltipId = await el.getAttribute('aria-describedby');
        expect(tooltipId).toBeTruthy();
        const tooltip = page.locator(`[id="${tooltipId}"]`);
        await el.hover();
        await expect(tooltip).toBeVisible();
        await expect(tooltip).toHaveText(item.description);
      } else {
        await expect(el).not.toHaveAttribute('aria-describedby', /.+/);
      }
    }

    const objectNames = page.locator('.final-output-group:not(:has(#final-items-title)):not(:has(#final-coins-title)) li .loot-tooltip-trigger');
    const objectCount = await objectNames.count();
    expect(objectCount).toBeGreaterThan(0);
    for (let i = 0; i < objectCount; i += 1) {
      const el = objectNames.nth(i);
      const name = ((await el.textContent()) ?? '').trim();
      const expected = objectsByName.get(name)?.description;
      expect(expected, `unknown object rendered: ${name}`).toBeTruthy();
      const tooltipId = await el.getAttribute('aria-describedby');
      const tooltip = page.locator(`[id="${tooltipId}"]`);
      await el.hover();
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toHaveText(expected!);
      await expect(el).not.toHaveAttribute('title', /.+/);
    }
  });

  test('shows custom tooltip for an unlinked magic item and no tooltip when description is missing', async ({ page, request }) => {
    const items = (await (await request.get('items.json')).json()) as Array<{
      name: string;
      rarity: string;
      themes: string[];
      description?: string;
      link?: string;
    }>;

    const candidates = items.filter(
      (item) => item.rarity === 'common' && item.themes.includes('armaments'),
    );
    const withDescription = candidates.find((item) => !item.link && item.description);
    expect(withDescription, 'expected an unlinked common armaments item with description in data').toBeTruthy();

    const noDescriptionName = '__No Description Test Item__';
    const modifiedItems = items.map((item) => ({ ...item }));
    modifiedItems.push({
      name: noDescriptionName,
      rarity: 'common',
      themes: ['armaments'],
      category: 'adventuring-gear',
    } as (typeof modifiedItems)[number]);

    const modifiedCandidates = modifiedItems.filter(
      (item) => item.rarity === 'common' && item.themes.includes('armaments'),
    );
    const withDescriptionIndex = modifiedCandidates.findIndex((item) => item.name === withDescription!.name);
    const noDescriptionIndex = modifiedCandidates.findIndex((item) => item.name === noDescriptionName);
    expect(withDescriptionIndex).toBeGreaterThanOrEqual(0);
    expect(noDescriptionIndex).toBeGreaterThanOrEqual(0);

    await page.route('**/items.json', async (route) => {
      await route.fulfill({ json: modifiedItems });
    });

    await page.goto('./');
    await expect(page.getByRole('button', { name: /Generate treasure/i })).toBeEnabled();
    await page.getByLabel(/Challenge rating/).fill('2');
    await page.getByRole('radio', { name: /Horde/i }).check();
    await page.getByLabel('Treasure theme').selectOption('armaments');

    // Deterministic roll sequence: mirrors existing CR2/horde/armaments tests in this file.
    await page.evaluate((queue) => {
      const originalRandom = Math.random;
      let index = 0;
      Math.random = () => (index < queue.length ? queue[index++] : originalRandom());
    }, [0.5, 0.5, 0.25, 0.5, (withDescriptionIndex + 0.5) / modifiedCandidates.length]);
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    const finalItems = page.locator('.final-output-group').filter({ hasText: 'Magic items' });
    const trigger = finalItems.locator('.loot-tooltip-trigger', { hasText: withDescription!.name }).first();
    await expect(trigger).toBeVisible();
    await expect(trigger).not.toHaveAttribute('title', /.+/);
    const tooltipId = await trigger.getAttribute('aria-describedby');
    const tooltip = page.locator(`[id="${tooltipId}"]`);
    await trigger.hover();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText(withDescription!.description as string);

    await page.evaluate((queue) => {
      const originalRandom = Math.random;
      let index = 0;
      Math.random = () => (index < queue.length ? queue[index++] : originalRandom());
    }, [0.5, 0.5, 0.25, 0.5, (noDescriptionIndex + 0.5) / modifiedCandidates.length]);
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    const row = finalItems.locator('li', { hasText: noDescriptionName }).first();
    await expect(row).toBeVisible();
    await expect(row.locator('a')).toHaveCount(0);
    await expect(row.locator('.loot-tooltip')).toHaveCount(0);
    await expect(row.locator('[title]')).toHaveCount(0);
  });

  test('shows custom tooltip on keyboard focus for linked and unlinked triggers', async ({ page, request }) => {
    const items = (await (await request.get('items.json')).json()) as Array<{
      name: string;
      rarity: string;
      themes: string[];
      description?: string;
      link?: string;
      category: string;
    }>;

    const linkedName = '__Linked Focus Item__';
    const unlinkedName = '__Unlinked Focus Item__';
    const linkedDescription = 'A linked item description shown on focus.';
    const unlinkedDescription = 'An unlinked item description shown on focus.';

    // Deterministic fixture: only two common armaments candidates, both with descriptions.
    // This avoids pinning random draw order beyond the established CR2/horde sequence used elsewhere.
    const modifiedItems = items.map((item) => ({ ...item }));
    modifiedItems.push(
      {
        name: linkedName,
        rarity: 'common',
        themes: ['armaments'],
        category: 'weapons',
        description: linkedDescription,
        link: 'https://example.com/linked-focus-item',
      } as (typeof modifiedItems)[number],
      {
        name: unlinkedName,
        rarity: 'common',
        themes: ['armaments'],
        category: 'adventuring-gear',
        description: unlinkedDescription,
      } as (typeof modifiedItems)[number],
    );

    const modifiedCandidates = modifiedItems.filter(
      (item) => item.rarity === 'common' && item.themes.includes('armaments'),
    );
    const linkedIndex = modifiedCandidates.findIndex((item) => item.name === linkedName);
    const unlinkedIndex = modifiedCandidates.findIndex((item) => item.name === unlinkedName);
    expect(linkedIndex).toBeGreaterThanOrEqual(0);
    expect(unlinkedIndex).toBeGreaterThanOrEqual(0);

    await page.route('**/items.json', async (route) => {
      await route.fulfill({ json: modifiedItems });
    });

    await page.goto('./');
    await expect(page.getByRole('button', { name: /Generate treasure/i })).toBeEnabled();
    await page.getByLabel(/Challenge rating/).fill('2');
    await page.getByRole('radio', { name: /Horde/i }).check();
    await page.getByLabel('Treasure theme').selectOption('armaments');

    // Roll linked item first (deterministic CR2/horde sequence, same shape as existing tests).
    await page.evaluate((queue) => {
      const originalRandom = Math.random;
      let index = 0;
      Math.random = () => (index < queue.length ? queue[index++] : originalRandom());
    }, [0.5, 0.5, 0.25, 0.5, (linkedIndex + 0.5) / modifiedCandidates.length]);
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    const finalItems = page.locator('.final-output-group').filter({ hasText: 'Magic items' });
    const linkedTrigger = finalItems.locator('a.loot-tooltip-trigger', { hasText: linkedName }).first();
    await expect(linkedTrigger).toBeVisible();
    await expect(linkedTrigger).toHaveAttribute('href', 'https://example.com/linked-focus-item');
    const linkedTooltipId = await linkedTrigger.getAttribute('aria-describedby');
    expect(linkedTooltipId).toBeTruthy();
    const linkedTooltip = page.locator(`[id="${linkedTooltipId}"]`);
    await expect(linkedTooltip).toHaveAttribute('role', 'tooltip');
    await linkedTrigger.focus();
    await expect(linkedTooltip).toBeVisible();
    await expect(linkedTooltip).toHaveText(linkedDescription);

    // Roll unlinked item second.
    await page.evaluate((queue) => {
      const originalRandom = Math.random;
      let index = 0;
      Math.random = () => (index < queue.length ? queue[index++] : originalRandom());
    }, [0.5, 0.5, 0.25, 0.5, (unlinkedIndex + 0.5) / modifiedCandidates.length]);
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    const unlinkedTrigger = finalItems.locator('span.loot-tooltip-trigger', { hasText: unlinkedName }).first();
    await expect(unlinkedTrigger).toBeVisible();
    await expect(unlinkedTrigger).toHaveAttribute('tabindex', '0');
    const unlinkedTooltipId = await unlinkedTrigger.getAttribute('aria-describedby');
    expect(unlinkedTooltipId).toBeTruthy();
    const unlinkedTooltip = page.locator(`[id="${unlinkedTooltipId}"]`);
    await expect(unlinkedTooltip).toHaveAttribute('role', 'tooltip');
    await unlinkedTrigger.focus();
    await expect(unlinkedTooltip).toBeVisible();
    await expect(unlinkedTooltip).toHaveText(unlinkedDescription);
  });

  test('stacks controls, preview, then final output on mobile and hides tooltips on mobile/tablet', async ({ browser, request }) => {
    const items = (await (await request.get('items.json')).json()) as Array<{
      name: string;
      rarity: string;
      themes: string[];
      description?: string;
    }>;
    const spells = (await (await request.get('spells.json')).json()) as Array<{
      name: string;
      level: number;
      description: string;
    }>;
    const candidates = items.filter((item) => item.rarity === 'common' && item.themes.includes('arcana'));
    const scrollIndex = candidates.findIndex((item) => item.name === 'Spell Scroll (Cantrip)');
    expect(scrollIndex).toBeGreaterThanOrEqual(0);
    const cantrips = spells.filter((spell) => spell.level === 0);
    const expectedSpell = cantrips[Math.floor(0.5 * cantrips.length)];

    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto('./');
    await expect(page.getByRole('button', { name: /Generate treasure/i })).toBeEnabled();
    await page.getByLabel(/Challenge rating/).fill('2');
    await page.getByRole('radio', { name: /Horde/i }).check();
    await page.getByLabel('Treasure theme').selectOption('arcana');
    await page.evaluate((queue) => {
      const originalRandom = Math.random;
      let index = 0;
      Math.random = () => (index < queue.length ? queue[index++] : originalRandom());
    }, [0.5, 0.5, 0.25, 0.5, (scrollIndex + 0.5) / candidates.length, 0.5]);
    await page.getByRole('button', { name: /Generate treasure/i }).click();

    const metrics = await page.evaluate(() => {
      const controls = document.querySelector('.controls-card') as HTMLElement;
      const preview = document.querySelector('.preview-card') as HTMLElement;
      const finalOutput = document.querySelector('.final-output-card') as HTMLElement;
      return {
        controlsBottom: controls.getBoundingClientRect().bottom,
        previewTop: preview.getBoundingClientRect().top,
        previewBottom: preview.getBoundingClientRect().bottom,
        finalTop: finalOutput.getBoundingClientRect().top,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });

    expect(metrics.controlsBottom).toBeLessThanOrEqual(metrics.previewTop + 2);
    expect(metrics.previewBottom).toBeLessThanOrEqual(metrics.finalTop + 2);
    expect(metrics.scrollWidth).toBe(metrics.clientWidth);

    // name still renders; tooltip bubble is suppressed on mobile/tablet width
    const trigger = page.locator('.loot-tooltip-trigger', { hasText: 'Spell Scroll (Cantrip)' }).first();
    await expect(trigger).toBeVisible();
    const tooltipId = await trigger.getAttribute('aria-describedby');
    const tooltip = page.locator(`[id="${tooltipId}"]`);
    await trigger.hover({ force: true });
    await expect(tooltip).toBeHidden();
    await expect(tooltip).toHaveText(expectedSpell.description);

    // Focus must also not reveal tooltip on mobile/tablet (<= 1024px rule).
    await trigger.focus();
    await expect(tooltip).toBeHidden();

    await context.close();
  });

  test('keeps preview card height locked to controls and scrolls preview when content overflows', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('button', { name: /Generate treasure/i })).toBeEnabled();

    const controls = page.locator('.controls-card');
    const preview = page.locator('.preview-card');

    // Expand controls to final size, then generate so the selected-object list renders.
    await page.getByLabel(/Challenge rating/).fill('20');
    await page.getByRole('radio', { name: /Horde/i }).check();
    await page.getByLabel('Replace part of the coin value with themed objects').check();
    await setRangeValue(page.locator('#replacement-percentage'), 100);
    await page.getByRole('button', { name: /Generate treasure/i }).click();
    await expect(page.locator('.selected-object-list li').first()).toBeVisible();

    const before = await page.evaluate(() => {
      const controlsEl = document.querySelector('.controls-card') as HTMLElement;
      const previewEl = document.querySelector('.preview-card') as HTMLElement;
      const list = document.querySelector('.selected-object-list') as HTMLElement;
      const listStyle = getComputedStyle(list);
      return {
        controlsH: controlsEl.offsetHeight,
        previewH: previewEl.offsetHeight,
        pageH: document.documentElement.scrollHeight,
        previewScrollH: previewEl.scrollHeight,
        previewClientH: previewEl.clientHeight,
        listOverflowY: listStyle.overflowY,
        listMaxHeight: listStyle.maxHeight,
      };
    });
    // Card heights are locked and the inner list is not its own scroll container.
    expect(before.previewH).toBe(before.controlsH);
    expect(before.listOverflowY).toBe('visible');
    expect(before.listMaxHeight).toBe('none');

    // Force much larger preview content without changing controls to prove the CSS lock.
    await page.evaluate(() => {
      const previewEl = document.querySelector('.preview-card') as HTMLElement;
      const filler = document.createElement('div');
      filler.id = 'overflow-filler';
      filler.style.height = '4000px';
      const content = previewEl.querySelector('.request-summary') ?? previewEl;
      content.appendChild(filler);
    });

    const after = await page.evaluate(() => {
      const controlsEl = document.querySelector('.controls-card') as HTMLElement;
      const previewEl = document.querySelector('.preview-card') as HTMLElement;
      return {
        controlsH: controlsEl.offsetHeight,
        previewH: previewEl.offsetHeight,
        pageH: document.documentElement.scrollHeight,
        previewScrollH: previewEl.scrollHeight,
        previewClientH: previewEl.clientHeight,
        previewOverflowY: getComputedStyle(previewEl).overflowY,
      };
    });

    // Row/page do not grow from preview overflow; the whole preview card scrolls.
    expect(after.controlsH).toBe(before.controlsH);
    expect(after.previewH).toBe(before.previewH);
    expect(after.previewH).toBe(after.controlsH);
    expect(after.pageH).toBe(before.pageH);
    expect(after.previewScrollH).toBeGreaterThan(after.previewClientH);
    expect(after.previewOverflowY).toBe('auto');

    await expect(controls).toBeVisible();
    await expect(preview).toBeVisible();
  });
});
