import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';

async function typography(label: Locator) {
  return label.evaluate((el) => {
    const css = getComputedStyle(el);
    return [css.fontFamily, css.fontSize, css.fontWeight, css.lineHeight, css.color];
  });
}

async function iconContrast(button: Locator) {
  return button.evaluate((el) => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const layers: string[] = [];
    for (let node: Element | null = el; node; node = node.parentElement)
      layers.unshift(getComputedStyle(node).backgroundColor);
    const paint = (color: string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = Array.from(context.getImageData(0, 0, 1, 1).data, (value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
    };
    paint('white');
    let background = 1.05;
    for (const layer of layers) background = paint(layer);
    const icon = paint(getComputedStyle(el).color);
    return Math.max(icon, background) / Math.min(icon, background);
  });
}

for (const mode of ['light', 'dark']) {
  test.describe(mode, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/#customers');
      if (mode === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
    });

    test('record actions and filters keep their size and place while filtering', async ({
      page,
      isMobile,
    }) => {
      for (const path of ['customers', 'products']) {
        await page.goto('/#' + path);
        const demo = page.locator('.record-demo');
        const query = demo.getByRole('textbox', { name: 'Tìm theo tên hoặc mã' });
        const control = demo.locator('.sd-search-field').first();
        const add = demo.getByRole('button', { name: /^Thêm (khách hàng|sản phẩm)$/ });
        await expect(add).toBeEnabled();
        // The web font can change text widths when it arrives.
        await page.evaluate(() => document.fonts.ready);
        const height = isMobile ? 44 : 36;
        const condition = demo.getByRole('button', { name: 'Thêm điều kiện' });
        const origin = { field: await control.boundingBox(), button: await add.boundingBox() };
        const check = async () => {
          const field = (await control.boundingBox())!;
          const button = (await add.boundingBox())!;
          const frame = (await demo.boundingBox())!;
          expect(field.height).toBe(height);
          expect(button.height).toBe(height);
          expect(button.x + button.width).toBeCloseTo(frame.x + frame.width, 0);
          expect(button.y + button.height).toBeLessThanOrEqual(field.y);
          expect({ field, button }).toEqual(origin);
          const next = (await condition.boundingBox())!;
          if (isMobile) expect(next.y).toBeGreaterThanOrEqual(field.y + field.height);
          else expect(next.y + next.height / 2).toBeCloseTo(field.y + field.height / 2, 0);
        };
        await check();
        await expect(add).toHaveCSS('padding-inline-start', '15px');
        await expect(add).toHaveCSS('border-radius', '8px');
        await expect(add.locator('svg')).toHaveCSS('font-size', '14px');
        await query.fill('Nguyễn '.repeat(20));
        await check();
        const clear = control.locator('.sd-search-field__clear');
        await query.press('Tab');
        await expect(clear).toBeFocused();
        await expect(control).toHaveCSS('outline-style', 'none');
        await clear.press('Enter');
        await expect(query).toHaveValue('');
        await expect(query).toBeFocused();
        await query.press('Tab');
        await expect(condition).toBeFocused();
        await check();
        await demo.getByRole('switch', { name: 'Chỉ xem' }).check();
        await expect(add).toBeDisabled();
        await check();
      }
    });

    for (const action of [
      {
        path: 'customers',
        name: 'Thêm khách hàng',
        selector: '.record-head .sd-button:last-child',
        property: 'backgroundColor',
      },
      {
        path: 'scan-input',
        name: 'Luôn sẵn sàng quét',
        selector: '.sd-scan-input__bar button',
        property: 'backgroundColor',
      },
    ] as const) {
      test(`${action.name} keeps visible hover and pressed states with readable text`, async ({ page }) => {
        await page.goto('/#' + action.path);
        const button = page.getByRole('button', { name: action.name });
        await expect(button).toBeEnabled();
        const color = () =>
          button.evaluate(async (el, property) => {
            await new Promise((resolve) => requestAnimationFrame(resolve));
            await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
            return getComputedStyle(el)[property];
          }, action.property);
        const contrast = async () => {
          // Axe only measures text. An icon needs 3:1 against what is painted behind it.
          if (!(await button.innerText()).trim())
            return expect(await iconContrast(button)).toBeGreaterThanOrEqual(3);
          const result = await new AxeBuilder({ page })
            .include(action.selector)
            .withRules(['color-contrast'])
            .analyze();
          expect(result.violations).toEqual([]);
          expect(result.passes).toHaveLength(1);
        };
        const rest = await color();
        await button.hover();
        const hover = await color();
        expect(hover).not.toEqual(rest);
        await contrast();
        await page.mouse.down();
        try {
          expect(await button.evaluate((el) => el.matches(':active'))).toBe(true);
          expect(await color()).not.toEqual(hover);
          await contrast();
        } finally {
          await page.mouse.up();
        }
      });
    }

    test('a filled selection keeps keyboard focus visible across the scroll track', async ({ page }) => {
      await page.goto('/#segmented');
      const demo = page.getByRole('region', { name: 'Chọn nhiều tháng' });
      const track = demo.getByRole('group', { name: 'Tháng báo cáo' });
      const month = (n: number) => track.getByRole('checkbox', { name: 'Tháng ' + n, exact: true });
      await track.scrollIntoViewIfNeeded();
      await month(1).focus();
      await page.keyboard.press('Home');
      const pageTop = await page.evaluate(() => scrollY);
      const visible = async (n: number) => {
        const choice = month(n);
        await expect(choice).toBeFocused();
        await expect(choice).toHaveCSS('outline-style', 'solid');
        const frame = (await track.boundingBox())!;
        const bounds = (await choice.boundingBox())!;
        expect(bounds.x).toBeGreaterThanOrEqual(frame.x);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(frame.x + frame.width);
        expect(await page.evaluate(() => scrollY)).toBe(pageTop);
        if (await choice.isChecked()) {
          await expect
            .poll(() =>
              choice.evaluate(async (el) => {
                await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
                const css = getComputedStyle(el);
                return css.outlineColor === css.color && css.outlineColor !== css.backgroundColor;
              }),
            )
            .toBe(true);
        }
      };
      await visible(1);
      await page.keyboard.press('ArrowRight');
      await visible(3);
      await page.keyboard.press('End');
      await visible(12);
      await expect(month(12)).not.toBeChecked();
      await page.keyboard.press('Space');
      await expect(month(12)).toBeChecked();
      await visible(12);
      await page.keyboard.press('ArrowRight');
      await visible(1);
      await expect(demo.locator('output')).toHaveText('model = [1,12]');
    });

    test('examples, dates and times share label metrics and picker geometry', async ({ page, isMobile }) => {
      await page.goto('/#autocomplete');
      const sample = page.locator('.stage label').filter({ hasText: 'Thành phố' }).first();
      const labelStyle = await typography(sample);
      await page.goto('/#booking');
      const form = page.locator('.booking');
      const day = form.locator('input[name="day"]');
      const time = form.locator('input[name="start"]');
      const measure = async (input: Locator) =>
        input.evaluate((el: HTMLInputElement) => {
          const label = el.labels![0]!;
          const control = el.closest('.sd-input__control, .sd-time__editor')!;
          const rect = control.getBoundingClientRect();
          const picker = control.querySelector('button[aria-haspopup="dialog"]')!;
          const icon = picker.getBoundingClientRect();
          return {
            y: rect.y,
            height: rect.height,
            gap: rect.top - label.getBoundingClientRect().bottom,
            center: icon.y + icon.height / 2 - rect.y - rect.height / 2,
            inset: rect.right - icon.right,
            iconWidth: icon.width,
            mark: getComputedStyle(label.querySelector('span')!).color,
          };
        });
      await expect(day).toBeVisible();
      for (const name of ['Tên lớp', 'Cơ sở', 'Ngày học', 'Giờ bắt đầu']) {
        expect(await typography(form.locator('label').filter({ hasText: name }).first())).toEqual(labelStyle);
      }
      const check = async () => {
        const { y: top, ...date } = await measure(day);
        const { y: start, ...clock } = await measure(time);
        expect(date.height).toBe(isMobile ? 44 : 36);
        expect(date.center).toBeCloseTo(0);
        expect(date.gap).toBe(6);
        expect(date.mark).not.toBe(labelStyle[4]);
        expect(clock).toEqual(date);
        if (!isMobile) expect(start).toBeCloseTo(top, 1);
      };
      await check();
      await form.locator('label').filter({ hasText: 'Giờ bắt đầu' }).click();
      await expect(time).toBeFocused();
      await time.fill('09:16');
      await time.press('Tab');
      await expect(time).toHaveAttribute('aria-invalid', 'true');
      const clock = form.locator('.sd-time .sd-input__picker');
      await expect(clock).toBeFocused();
      await expect(clock).toHaveCSS('outline-style', 'solid');
      await expect(form.locator('.sd-time .sd-input__control')).toHaveCSS('outline-style', 'none');
      await check();
      await time.fill('09:15');
      await form.getByRole('radio', { name: 'Nhiều buổi' }).click();
      for (const selector of ['.sd-date-range', '.sd-time']) {
        const group = form.locator('fieldset' + selector);
        await expect(group).toHaveCSS('border-top-width', '0px');
        await expect(group.locator('input:not([type=hidden])')).toHaveCount(2);
        const inputs = group.locator('input:not([type=hidden])');
        const labels = await group.locator('label').all();
        expect(labels).toHaveLength(2);
        if (selector === '.sd-date-range') {
          // One caption names both dates. Each date keeps a label for assistive technology.
          const caption = group.locator('legend');
          expect(await typography(caption)).toEqual(labelStyle);
          await caption.click();
          await expect(inputs.first()).toBeFocused();
          for (const [index, label] of labels.entries()) {
            const id = await label.evaluate((el: HTMLLabelElement) => el.control!.id);
            await expect(inputs.nth(index)).toHaveAttribute('id', id);
          }
          continue;
        }
        for (const label of labels) {
          expect(await typography(label)).toEqual(labelStyle);
          await label.click();
          expect(await label.evaluate((el: HTMLLabelElement) => el.control === document.activeElement)).toBe(
            true,
          );
        }
      }
    });
  });
}
