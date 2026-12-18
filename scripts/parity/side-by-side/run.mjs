// Run the same scenarios on both pages and compare every step.
// node scripts/parity/side-by-side/run.mjs [file of scenarios] [part of a scenario name]
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { openPair } from './browser.mjs';
import { here } from './build.mjs';
import { report } from './report.mjs';
import { drive, inPage } from './tools.mjs';

const [file, only] = process.argv.slice(2);
const names = readdirSync(join(here, 'scenarios')).map((name) => name.replace('.mjs', ''));
const pair = await openPair();
for (const title of names.filter((name) => !file || name === file)) {
  /**
   * Each scenario runs inside the page and returns [step, value] pairs. It can only use its `tools`. The name
   * of the scenario is also the path of its requests. `setups` run before the page loads. `pages` hold the
   * options of the browser.
   */
  const { scenarios, setups = {}, accept, driven, apart = [] } = await import(`./scenarios/${title}.mjs`);
  const result = report(title);
  accept?.(result);
  for (const [name, scenario] of Object.entries(scenarios)) {
    if (only && !name.includes(only)) continue;
    const pages = await pair.open({ setup: setups[name] });
    const { angular, react } = await pages.each(
      (page) => (driven ? drive(page, scenario) : page.evaluate(inPage, [scenario.toString(), name])),
      apart.includes(name),
    );
    const other = new Map(react);
    for (const [label, value] of angular) {
      result.compare(name, label, value, other.get(label));
      other.delete(label);
    }
    for (const [label, value] of other) result.compare(name, label, undefined, value);
    result.problems(name, pages);
    await pages.close();
  }

  result.finish();
}
await pair.close();
