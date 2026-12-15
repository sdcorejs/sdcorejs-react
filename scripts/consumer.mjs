import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { build } from 'vite';

const cwd = mkdtempSync(join(tmpdir(), 'sd-react-consumer-'));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const npm = (args, dir = cwd) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd: dir, encoding: 'utf8' });
const fixture = (name, content) => writeFileSync(join(cwd, name), content);
try {
  const [pack] = JSON.parse(
    npm(['pack', '-w', '@sdcorejs/react', '--pack-destination', cwd, '--json'], process.cwd()),
  );
  assert(
    pack.files.every(
      (f) => /^(dist\/|package\.json|LICENSE|README\.md)/.test(f.path) && !f.path.includes('.spec.'),
    ),
  );
  const deps = json('package.json').devDependencies;
  fixture(
    'package.json',
    JSON.stringify({
      name: 'sd-react-probe',
      private: true,
      type: 'module',
      dependencies: Object.fromEntries(
        ['react', 'react-dom', 'antd', '@types/react', '@types/react-dom'].map((k) => [k, deps[k]]),
      ),
    }),
  );
  npm(['install', '--no-audit', '--no-fund', '--ignore-scripts', '--prefer-offline', './' + pack.filename]);
  const path = join(cwd, 'node_modules/@sdcorejs/react');
  const pkg = json(join(path, 'package.json'));
  const entries = Object.entries(pkg.exports);
  for (const [key, entry] of entries) {
    for (const file of typeof entry === 'string' ? [entry] : Object.values(entry))
      assert(existsSync(join(path, file)), key + ' ' + file);
  }
  assert(!Object.keys(json(join(cwd, 'package-lock.json')).packages).some((k) => k.includes('@angular/')));
  fixture(
    'consumer.tsx',
    `import { SdCoreProvider, type ISdCoreConfiguration, useSdI18n } from '@sdcorejs/react'
 import { SdButton } from '@sdcorejs/react/components/button'
 import { SdInput } from '@sdcorejs/react/forms/input'
 import { sdIsEmpty } from '@sdcorejs/react/utilities/data-state'
 import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table'
 import { SdTree } from '@sdcorejs/react/components/tree'
 import { SdModal } from '@sdcorejs/react/components/modal'
 import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer'
 import { SdServicesProvider, useSdApi } from '@sdcorejs/react/services'
 type RecordRow = { id:number, label:string }
 const empty: (value:unknown)=>boolean = sdIsEmpty
 const table: SdTableOption<RecordRow> = {
   type:'local', rowKey:'id', items:()=>[],
   columns:[{field:'label', title:'Customer', type:'string'}]
 }
 // @ts-expect-error fields must refer to a member of the row
 const invalidField: SdTableOption<RecordRow>['rowKey'] = 'another'
 export function useRecords() {
   const api=useSdApi()
   return (signal:AbortSignal)=>api.get<RecordRow[]>('/records',{signal})
 }
 export const Views=()=> <SdServicesProvider>
   <SdModal title="Customers" beforeClose={async()=>empty([])}><SdTable option={table} /></SdModal>
   <SdSideDrawer title="Regions"><SdTree items={[{id:'r',label:'Region',data:0}]} /></SdSideDrawer>
 </SdServicesProvider>
 const configuration={language:'vi'} satisfies ISdCoreConfiguration
 export const Example=()=> {
 const {t}=useSdI18n()
 // @ts-expect-error unknown key
 t('not.a.key')
 return <SdCoreProvider configuration={configuration}>
 <SdInput model={null} label="Customer" onModelChange={v=>v?.trim()} maxlength={10} />
 <SdButton title="Save" type="fill" />
 </SdCoreProvider>
 }
 // @ts-expect-error vendor variant is not a Core type
 export const invalid=<SdButton type="primary" />`,
  );
  execFileSync(
    process.execPath,
    [
      resolve('node_modules/typescript/bin/tsc'),
      '--strict',
      '--skipLibCheck',
      '--module',
      'nodenext',
      '--target',
      'es2022',
      '--jsx',
      'react-jsx',
      '--noEmit',
      'consumer.tsx',
    ],
    { cwd, stdio: 'inherit' },
  );
  fixture(
    'check.mjs',
    `import assert from 'node:assert/strict'
 import {createElement as h} from 'react'
 import {renderToString} from 'react-dom/server'
 import * as root from '@sdcorejs/react'
 import {SdButton} from '@sdcorejs/react/components'
 import {SdInput} from '@sdcorejs/react/forms'
 import {useSdI18n} from '@sdcorejs/react/i18n'
 import {SdCoreProvider} from '@sdcorejs/react/core'
 import {sdIsEmpty} from '@sdcorejs/react/utilities/data-state'
 assert.equal(root.sdIsEmpty,sdIsEmpty)
 assert.equal(sdIsEmpty([]),true)
 assert.equal(sdIsEmpty(0),false)
 assert.equal(root.SdButton,SdButton)
 assert.equal(root.SdInput,SdInput)
 assert.equal(root.SdCoreProvider,SdCoreProvider)
 function Consumer(){ return h(SdButton,{title:useSdI18n().t('core.common.cancel')}) }
 const html=renderToString(h(root.SdCoreProvider,{configuration:{language:'en'}},h(Consumer),h(SdInput,{model:'Alpha',label:'Customer'})))
 assert.match(html,/Cancel/)
 assert.match(html,/Alpha/)
 for(const key of ${JSON.stringify(entries.map(([key]) => key).filter((k) => k !== '.' && !k.endsWith('.css')))}) await import('@sdcorejs/react'+key.slice(1))
 `,
  );
  execFileSync(process.execPath, ['check.mjs'], { cwd, stdio: 'inherit' });
  fixture('small.js', "import {sdIsEmpty} from '@sdcorejs/react'; export {sdIsEmpty}");
  const result = await build({
    configFile: false,
    root: cwd,
    logLevel: 'error',
    build: {
      write: false,
      lib: { entry: join(cwd, 'small.js'), formats: ['es'] },
      rolldownOptions: { external: /^(react(-dom)?|antd|@ant-design\/icons|@sdcorejs\/utils)(\/|$)/ },
    },
  });
  const chunks = [result].flat().flatMap((r) => r.output.filter((x) => x.type === 'chunk'));
  const js = chunks.map((c) => c.code).join('');
  assert(
    js.includes('sdIsEmpty') && !/SdInput|SdButton|core.form.input|from "antd"/.test(js),
    'Unexpected UI code in a pure import',
  );
  console.log(
    JSON.stringify({
      packedBytes: pack.size,
      unpackedBytes: pack.unpackedSize,
      entries: entries.length,
      pureImportBytes: Buffer.byteLength(js),
      ssr: true,
      types: true,
    }),
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
