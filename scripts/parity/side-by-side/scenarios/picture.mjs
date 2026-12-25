// The image editor, with a real picture and real pixels.
import { both, same, sorted, withScreen } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept(result) {
  for (const name of ['image', 'imageCrop', 'imageFailures'])
    result.accept(
      name,
      'The panel is a group with a name, and the list of formats is not a field that must be filled: it always has a value.',
      both(
        (angular, react, step) =>
          step.endsWith('for a reader') &&
          same(
            angular.map((line) => line.replace(/^(combobox .*?)( \[disabled\])? \[required\]$/, '$1$2')),
            react.filter((line) => line !== 'group Tùy chỉnh'),
          ),
      ),
    );
  result.accept(
    'image',
    'The buttons of the toolbar are 28 px, as the small buttons everywhere in React. That leaves 4 px more for the picture.',
    both(
      (angular, react, step) =>
        / crop\b/.test(step) && react.every((value, index) => Math.abs(value - angular[index]) <= 4),
    ),
  );
}

/** Four quarters in four colors, 400 × 200. */
const draw = (page, name = 'a', { width = 400, height = 200, type = 'image/png', glass = false } = {}) =>
  page.evaluate(
    async ([name, width, height, type, glass]) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const brush = canvas.getContext('2d');
      ['#d22', '#2a2', '#22d', glass ? 'transparent' : '#dd2'].forEach((color, index) => {
        brush.fillStyle = color;
        brush.fillRect(
          (index % 2) * (width / 2),
          Math.floor(index / 2) * (height / 2),
          width / 2,
          height / 2,
        );
      });
      const blob = await new Promise((done) => canvas.toBlob(done, type));
      window.pictures[name] = new File([blob], `${name}.${type.slice(6)}`, { type });
    },
    [name, width, height, type, glass],
  );
/** The result, and the colors in the middle of its quarters. */
const result = async (page) =>
  sorted(
    await page.evaluate(() =>
      window.sd
        .ref()
        .getResult()
        .then(
          async ({ blob, file, size, ...rest }) => {
            const picture = await createImageBitmap(blob);
            const canvas = document.createElement('canvas');
            canvas.width = picture.width;
            canvas.height = picture.height;
            const brush = canvas.getContext('2d');
            brush.drawImage(picture, 0, 0);
            const at = (x, y) => [
              ...brush.getImageData(Math.floor(picture.width * x), Math.floor(picture.height * y), 1, 1).data,
            ];
            return {
              ...rest,
              file: file && [file.name, file.type],
              real: [picture.width, picture.height],
              weighs: size === blob.size && size > 0,
              colors: [at(0.25, 0.25), at(0.75, 0.25), at(0.25, 0.75), at(0.75, 0.75)],
            };
          },
          (error) => ({ code: error.code, stage: error.stage, message: error.message }),
        ),
    ),
  );
const settle = (page) => page.waitForTimeout(700);
const part = (page, name) => page.locator(`[data-autoid="components-image-editor-i-${name}"]`);
const press = async (page, name) => {
  const target = part(page, name);
  const button = target.locator('button');
  await ((await button.count()) ? button.first() : target).click();
  // Both buttons ignore a second click within 300 ms.
  await page.waitForTimeout(320);
};
/** The numbers of the panel. */
const numbers = (page) =>
  page.evaluate(() =>
    ['crop-x', 'crop-y', 'crop-width', 'crop-height', 'output-width', 'output-height'].map((name) => {
      const host = document.querySelector(`[data-autoid="components-image-editor-i-${name}"]`);
      return (host?.matches('input') ? host : host?.querySelector('input'))?.value ?? null;
    }),
  );
const crop = (page) =>
  part(page, 'crop').evaluate((box) => {
    // Where its middle is from the middle of the stage, which is not of the same height in both.
    const { left, top, width, height } = box.getBoundingClientRect();
    const stage = document
      .querySelector('[data-autoid="components-image-editor-i-stage"]')
      .getBoundingClientRect();
    const [x, y] = [left + width / 2 - stage.left, top + height / 2 - stage.top];
    return [x - stage.width / 2, y - stage.height / 2, width, height].map((value) => Math.round(value) + 0);
  });

const steps = {
  async image({ page, show, patch, step, aria, text, events }) {
    await show('imageEditor', { option: { autoId: 'i' } });
    await step('empty', text());
    await step('empty for a reader', aria());
    await draw(page);
    await patch({ source: 'a' });
    await page.waitForTimeout(1200);
    await step('open', text());
    await step('open for a reader', aria());
    await step('numbers', numbers(page));
    await step('crop', crop(page));
    await step('as it is', result(page));
    for (const name of ['rotate-right', 'flip-horizontal', 'flip-vertical', 'rotate-left', 'rotate-left']) {
      await press(page, name);
      await step(name, numbers(page));
      await step(name + ' crop', crop(page));
      await step(name + ' result', result(page));
    }
    await press(page, 'undo');
    await step('undone', result(page));
    await press(page, 'redo');
    await step('done again', result(page));
    await press(page, 'reset');
    await step('reset', result(page));
    await press(page, 'undo');
    await step('not reset', result(page));
    await step('nothing told', events());
  },

  async imageCrop({ page, show, step, aria, focus }) {
    await draw(page);
    await show('imageEditor', { source: 'a', option: { autoId: 'i' } });
    await settle(page);
    const ratios = page.locator('#stage [role=radio], #stage input[type=radio]');
    await step('ratios', ratios.count());
    await page.getByText('1:1', { exact: true }).first().click();
    await settle(page);
    await step('square', numbers(page));
    await step('square crop', crop(page));
    await part(page, 'crop').focus();
    await step('focus', focus());
    for (const key of [
      'ArrowLeft',
      'Shift+ArrowLeft',
      'ArrowDown',
      'Control+ArrowLeft',
      'Control+Shift+ArrowDown',
    ]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(80);
      await step(key, numbers(page));
    }
    await step('square result', result(page));
    const drag = async (from, by) => {
      const box = await from.boundingBox();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + by[0] / 2, y + by[1] / 2, { steps: 3 });
      await page.mouse.move(x + by[0], y + by[1], { steps: 3 });
      await page.mouse.up();
      await page.waitForTimeout(100);
    };
    await drag(part(page, 'crop'), [80, 0]);
    await step('dragged', numbers(page));
    await drag(part(page, 'handle-se'), [-60, -60]);
    await step('smaller', numbers(page));
    await drag(part(page, 'handle-nw'), [30, 5]);
    await step('from the other corner', numbers(page));
    await step('crop', crop(page));
    await part(page, 'crop').focus();
    await page.keyboard.press('Control+z');
    await step('one step back', numbers(page));
    await page.keyboard.press('Control+Shift+z');
    await step('and forth', numbers(page));
    await page.keyboard.press('+');
    await page.waitForTimeout(100);
    await step('zoomed', crop(page));
    await step('zoom', part(page, 'zoom-value').textContent());
    await page.keyboard.press('0');
    await page.waitForTimeout(100);
    await step('all in view', crop(page));
    await step('for a reader', aria());
  },

  async imageOutput({ page, show, patch, step, text, events }) {
    await draw(page, 'glass', { glass: true });
    await show('imageEditor', {
      source: 'glass',
      option: {
        autoId: 'i',
        output: { format: 'image/jpeg', background: '#00ffff', width: 100, height: 100 },
      },
    });
    await settle(page);
    await step('fits into 100', numbers(page));
    await step('jpeg', result(page));
    await page.waitForTimeout(700);
    await step('words', text());
    const type = async (name, value) => {
      const host = part(page, name);
      const field = (await host.locator('input').count()) ? host.locator('input') : host;
      await field.fill(value);
      await field.press('Enter');
      await page.waitForTimeout(100);
    };
    await type('output-width', '60');
    await step('60 wide', numbers(page));
    await step('60 wide result', result(page));
    await type('output-height', '9999');
    await step('too high', numbers(page));
    await type('crop-width', '150');
    await step('narrow', numbers(page));
    await type('crop-x', '400');
    await step('at the edge', numbers(page));
    await step('narrow result', result(page));
    await patch({
      option: {
        autoId: 'i',
        output: { formats: ['image/webp'], quality: 0.5 },
        limits: { maxOutputPixels: 5000 },
      },
    });
    await settle(page);
    await step('with a limit', result(page));
    for (const option of [
      { aspectRatio: 1, lockAspectRatio: true, output: { fileName: 'anh.dai.dien', resultType: 'blob' } },
      { aspectRatio: 16 / 9, output: { resultType: 'file', format: 'image/webp' } },
      { aspectRatio: 0.5, aspectRatios: [{ label: 'Dọc', value: 0.5 }] },
      { output: { width: 1000, allowUpscale: true } },
      { output: { width: 1000 } },
    ]) {
      await show('imageEditor', { source: 'glass', option: { autoId: 'i', ...option } });
      await settle(page);
      await step(JSON.stringify(option), result(page));
      await step(JSON.stringify(option) + ' numbers', numbers(page));
      await page.waitForTimeout(500);
      await step(JSON.stringify(option) + ' words', text());
    }
    await step('told', events());
  },

  async imageFailures({ page, show, step, text, aria, events }) {
    await page.evaluate(() => {
      window.pictures.text = new File(['xin chào'], 'a.png', { type: 'image/png' });
      window.pictures.empty = new File([], 'empty.png', { type: 'image/png' });
      const png = [
        137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 9, 0, 0, 0, 9, 8, 6, 0, 0, 0,
      ];
      window.pictures.broken = new File([new Uint8Array(png)], 'broken.png', { type: 'image/png' });
    });
    await draw(page);
    for (const [source, limits] of [
      ['text'],
      ['empty'],
      ['broken'],
      ['a', { maxSourceSize: 10 }],
      ['a', { maxSourcePixels: 1000 }],
    ]) {
      await show('imageEditor', { source, option: { autoId: 'i', limits } });
      await settle(page);
      const name = source + JSON.stringify(limits ?? '');
      await step(name, text());
      await step(name + ' for a reader', aria());
      await step(name + ' told', events());
      await step(name + ' result', result(page));
    }
  },
};
export const scenarios = withScreen(steps);
