import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/**
 * Wait until nothing on the page moves or fades. Looping indicators do not count.
 * One motion can start the next, so two quiet frames in a row are needed.
 */
export async function rest(page: Page) {
  await page.evaluate(async () => {
    for (let quiet = 0; quiet < 2;) {
      await new Promise(requestAnimationFrame);
      const motion = document
        .getAnimations()
        .filter(
          ({ playState, playbackRate, effect }) =>
            playState === 'running' &&
            playbackRate !== 0 &&
            Number.isFinite(effect?.getComputedTiming().endTime),
        );
      quiet = motion.length ? 0 : quiet + 1;
      await Promise.allSettled(motion.map(({ finished }) => finished));
    }
  });
}

/**
 * Check the page, or one part of it, with axe. Colors fade when the theme changes or a dialog opens, also
 * on the page behind it. A contrast check in between would measure neither theme.
 */
export async function violations(page: Page, part?: string) {
  await rest(page);
  const axe = new AxeBuilder({ page });
  return (await (part ? axe.include(part) : axe).analyze()).violations;
}
