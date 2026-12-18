import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';

async function waitForMotion(region: Locator) {
  await region.evaluate(async (el) => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const animations = el.ownerDocument
      .getAnimations()
      .filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime));
    await Promise.allSettled(animations.map((animation) => animation.finished));
  });
}

async function labelGap(editor: Locator) {
  return editor.evaluate((node: HTMLInputElement) => {
    const label = node.labels?.[0];
    if (!label) throw new Error('Expected a linked field label');
    const control = node.closest('.sd-input__control') ?? node;
    return control.getBoundingClientRect().top - label.getBoundingClientRect().bottom;
  });
}

for (const mode of ['light', 'dark']) {
  test.describe(mode, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/#button');
      if (mode === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
    });

    test('Ant button keeps a visible color, focus and pressed state', async ({ page }) => {
      const button = page.getByRole('button', { name: 'Lưu thay đổi' });
      await expect(button).toBeVisible();
      const style = await button.evaluate((node) => {
        const css = getComputedStyle(node);
        return {
          radius: parseFloat(css.borderRadius),
          height: node.clientHeight,
          background: css.backgroundColor,
        };
      });
      expect(style.radius).toBeLessThan(style.height / 2);
      expect(style.background).not.toBe('rgba(0, 0, 0, 0)');
      await button.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(button).toBeFocused();
      await expect(button).toHaveCSS('outline-style', 'solid');
      await button.hover();
      await expect(button).not.toHaveCSS('background-color', style.background);
      await button.evaluate(async (el) => {
        await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
      });
      const hover = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
      await page.mouse.down();
      try {
        await expect(button).not.toHaveCSS('background-color', hover);
        expect(await button.evaluate((el) => el.matches(':active'))).toBe(true);
      } finally {
        await page.mouse.up();
      }
      await expect(page.getByRole('status')).toHaveText('onClick × 1');
    });

    test('the editor and clear action never paint competing focus rings', async ({ page }) => {
      for (const path of ['table', 'search-field']) {
        await page.goto('/#' + path);
        const frame = page
          .locator(path === 'table' ? '.sd-table .sd-search-field' : '.stage .sd-search-field')
          .first();
        const input = frame.locator('input');
        await input.click();
        await expect(input).toBeFocused();
        await expect(input).toHaveCSS('outline-style', 'none');
        await expect(input).toHaveCSS('box-shadow', 'none');
        await expect(frame).toHaveCSS('outline-style', 'none');
        await expect(frame).not.toHaveCSS('box-shadow', 'none');
        await input.fill('HQ');
        await input.press('Tab');
        const clear = frame.locator('.sd-search-field__clear');
        await expect(clear).toBeFocused();
        await expect(clear).toHaveCSS('outline-style', 'solid');
        await expect(frame).toHaveCSS('outline-style', 'none');
        await expect(frame).toHaveCSS('box-shadow', 'none');
        await clear.press('Shift+Tab');
        await expect(input).toBeFocused();
        await expect(input).toHaveCSS('outline-style', 'none');
        await expect(frame).toHaveCSS('outline-style', 'none');
        await expect(frame).not.toHaveCSS('box-shadow', 'none');
      }
    });

    test('a focused editor has a primary edge in a soft ring, and an invalid one keeps its error edge', async ({
      page,
    }) => {
      await page.goto('/#booking');
      const form = page.getByRole('form', { name: 'Lịch đào tạo' });
      const save = form.getByRole('button', { name: 'Kiểm tra lịch' });
      const title = form.getByRole('textbox', { name: /Tên lớp/ });
      const look = async () => {
        await waitForMotion(title);
        return title.evaluate((el) => {
          const css = getComputedStyle(el.closest('.sd-input__control')!);
          return { edge: css.borderTopColor, ring: css.boxShadow, outline: css.outlineStyle };
        });
      };
      await title.focus();
      const valid = await look();
      expect(valid.outline).toBe('none');
      expect(valid.ring).not.toBe('none');
      await save.click();
      await expect(title).toHaveAttribute('aria-invalid', 'true');
      await save.focus();
      const resting = await look();
      expect(resting.edge).not.toBe(valid.edge);
      expect(resting.ring).not.toBe('none');
      await title.focus();
      const focused = await look();
      expect(focused.outline).toBe('none');
      expect(focused.edge).toBe(resting.edge);
      expect(focused.ring).not.toBe('none');
      expect(focused.ring).not.toBe(resting.ring);
    });

    test('address label stays above the editor and the condition name fits its target', async ({ page }) => {
      await page.goto('/#operator');
      const stage = page.locator('.stage');
      const editor = stage.getByRole('textbox', { name: 'Địa chỉ' });
      const button = stage.getByRole('button', { name: /Điều kiện/ });
      const gap = await labelGap(editor);
      expect(gap).toBeGreaterThanOrEqual(3);
      await stage.locator('label').filter({ hasText: 'Địa chỉ' }).click();
      await expect(editor).toBeFocused();
      for (const value of ['', 'Hà Nội', 'Thành phố Hồ Chí Minh '.repeat(6)]) {
        await editor.fill(value);
        expect(await labelGap(editor)).toBeCloseTo(gap);
        const target = (await button.boundingBox())!;
        await expect(button).toHaveText('Chứa');
        for (const part of [button.getByText('Chứa'), button.locator('svg')]) {
          const bounds = (await part.boundingBox())!;
          expect(bounds.x - target.x).toBeGreaterThanOrEqual(3);
          expect(target.x + target.width - bounds.x - bounds.width).toBeGreaterThanOrEqual(3);
          expect(Math.abs(bounds.y + bounds.height / 2 - target.y - target.height / 2)).toBeLessThan(2);
        }
        expect((await editor.boundingBox())!.x - target.x - target.width).toBeGreaterThanOrEqual(3);
      }
      await editor.press('Shift+Tab');
      await expect(button).toBeFocused();
      await expect(button).toHaveCSS('outline-style', 'solid');
      const ring = await button.evaluate((el) => {
        const css = getComputedStyle(el);
        return parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset);
      });
      const target = (await button.boundingBox())!;
      expect((await editor.boundingBox())!.x - target.x - target.width - ring).toBeGreaterThanOrEqual(2);
      await expect(stage.locator('.sd-input__control')).toHaveCSS('outline-style', 'none');
      const tooltip = page.getByRole('tooltip');
      await expect(tooltip).toBeVisible();
      await waitForMotion(tooltip);
      const label = (await stage.locator('label').boundingBox())!;
      expect((await tooltip.boundingBox())!.y).toBeGreaterThan(label.y + label.height);
      const contrast = await new AxeBuilder({ page })
        .include('[role="tooltip"]')
        .withRules(['color-contrast'])
        .analyze();
      expect(contrast.violations).toEqual([]);
      if (mode === 'dark') expect(contrast.passes).toHaveLength(1);
    });

    test('note dialogs have trailing close actions and stable linked labels', async ({ page }) => {
      for (const path of ['side-drawer', 'modal']) {
        await page.goto('/#' + path);
        const trigger = page.getByRole('button', { name: 'Mở ghi chú' });
        await trigger.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'Ghi chú' });
        const editor = dialog.getByRole('textbox', { name: 'Nội dung' });
        const close = dialog.getByRole('button').first();
        await expect(close).toBeVisible();
        // A scaled dialog can report different rectangles within a single frame.
        await waitForMotion(dialog);
        await close.click({ trial: true });
        const frame = (await dialog.boundingBox())!;
        const target = (await close.boundingBox())!;
        expect(target.x).toBeGreaterThan(frame.x + frame.width / 2);
        expect(target.x + target.width).toBeLessThanOrEqual(frame.x + frame.width);
        const gap = await labelGap(editor);
        expect(gap).toBeGreaterThanOrEqual(3);
        await editor.fill('Nội dung ghi chú');
        expect(await labelGap(editor)).toBeCloseTo(gap);
        await close.click();
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
      }
    });
  });
}
