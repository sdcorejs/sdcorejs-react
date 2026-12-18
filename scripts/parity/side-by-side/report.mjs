// Count equal answers and list the differences, grouped by name.
import { inspect } from 'node:util';

export function report(title) {
  const groups = new Map();
  const problems = [];
  const accepted = [];
  return {
    /** A difference with a reason. `test` gets the input and both answers. */
    accept(name, reason, test) {
      accepted.push({ name, reason, test, count: 0 });
    },
    compare(name, input, angular, react) {
      const group = groups.get(name) ?? groups.set(name, { same: 0, different: [] }).get(name);
      if (angular === react) group.same++;
      else {
        const rule = accepted.find((item) => item.name === name && item.test(input, angular, react));
        if (rule) rule.count++;
        else group.different.push({ input, angular, react });
      }
    },
    problems(where, { angular, react }) {
      for (const [side, page] of Object.entries({ angular, react }))
        for (const text of new Set(page.problems.filter((t) => !t.includes('Failed to load resource'))))
          problems.push(`${side} ${where}: ${text.slice(0, 200)}`);
    },
    finish() {
      let same = 0,
        different = 0;
      for (const [name, group] of groups) {
        same += group.same;
        different += group.different.length;
        console.log(
          `${group.different.length ? 'DIFF' : 'same'}  ${name}  ${group.same} equal, ${group.different.length} different`,
        );
        for (const { input, angular, react } of group.different.slice(0, Number(process.env.SHOW ?? 6)))
          console.log(
            `        ${inspect(input, { breakLength: Infinity, depth: 4 }).slice(0, 160)}\n          angular ${String(angular).slice(0, 220)}\n          react   ${String(react).slice(0, 220)}`,
          );
      }
      for (const { name, reason, count } of accepted)
        if (count) console.log(`accepted  ${name}  ${count}: ${reason}`);
      for (const text of problems) console.log('problem ' + text);
      const known = accepted.reduce((sum, { count }) => sum + count, 0);
      console.log(`${title}: ${same} equal, ${known} accepted, ${different} different`);
      if (different || problems.length) process.exitCode = 1;
      return different;
    },
  };
}
