import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';
import { analyzeRenderer } from '../../../scripts/design-system-check.mjs';

function analyze(files, documentation = '', stories = {}) {
  const rendererRoot = resolve('fixture-renderer');
  const catalogRoot = resolve('fixture-design-system/src/catalog');
  const sources = new Map([
    ...Object.entries({
      'jsx.d.ts':
        'declare namespace JSX { interface Element { jsx: true } interface IntrinsicElements { [tag: string]: any } }',
      ...files,
    }).map(([file, source]) => [resolve(rendererRoot, file), source]),
    ...Object.entries(stories).map(([file, source]) => [
      resolve(catalogRoot, file),
      source,
    ]),
  ]);
  const options = { strict: true, jsx: ts.JsxEmit.Preserve, types: [] };
  const host = ts.createCompilerHost(options);
  const originalRead = host.getSourceFile;
  const originalExists = host.fileExists;
  const originalDirectoryExists = host.directoryExists;
  host.getSourceFile = (file, languageVersion) =>
    sources.has(resolve(file))
      ? ts.createSourceFile(
          file,
          sources.get(resolve(file)),
          languageVersion,
          true,
        )
      : originalRead(file, languageVersion);
  host.fileExists = file => sources.has(resolve(file)) || originalExists(file);
  host.directoryExists = dir =>
    [...sources.keys()].some(file => file.startsWith(resolve(dir) + sep)) ||
    originalDirectoryExists(dir);
  return analyzeRenderer(
    ts.createProgram([...sources.keys()], options, host),
    rendererRoot,
    documentation,
    catalogRoot,
  );
}

test('checks layout in JSX attributes and groups nested render helpers', () => {
  const report = analyze({
    'pages/workspace/index.tsx': [
      'declare function cn(...args: unknown[]): string;',
      'declare function cva(...args: unknown[]): string;',
      'declare const condition: boolean, unknownClass: string;',
      'export function Screen({ className: outer }: { className?: string }) {',
      '  const renderBad = (className: string) => <button className={className} />;',
      '  const renderGood = () => <div className={outer} style={{width: 20, "--pane": 3}} />;',
      '  return <section className={cn("sm:flex @max-md/rail:grid -mt-2 w-1/2 max-w-md text-left", condition && "gap-2", condition ? "flex-col" : undefined)}>',
      '    <span className={`gap-2 text-lg ${unknownClass}`} style={{...{color: "red"}, height: 30}} />',
      '    <div className="focus:flex cursor-pointer w-[5px] flex! basis-lg -order-2 content-none" />',
      '    <div className={cva("flex", { variants: { tone: { bad: "bg-accent" } }, defaultVariants: {tone: "bad"} })} />',
      '    <div {...{ className: `w-${2} shadow-sm`, style: { padding: 2 } }} />',
      '    <div className={cva("flex", unknownClass)} />',
      '    <svg><path d="" /></svg>',
      '    {renderGood()}{renderBad("")}',
      '  </section>;',
      '}',
      'export class Layout {',
      '  render() { return <article className="inline-grid" />; }',
      '}',
    ].join('\n'),
    'main.tsx': 'export const value = 1;',
    'pages/workspace/ignored.test.tsx': 'export const Test = () => <button />;',
  });
  const byRule = rule =>
    report.violations
      .filter(item => item.rule === rule)
      .map(item => item.token);
  assert.deepEqual(byRule('raw-element'), ['button']);
  assert.deepEqual(byRule('class-allowlist'), [
    'text-lg',
    'focus:flex',
    'cursor-pointer',
    'w-[5px]',
    'flex!',
    'content-none',
    'bg-accent',
    'shadow-sm',
  ]);
  assert.deepEqual(byRule('class-dynamic'), [
    'className',
    'unknownClass',
    'unknownClass',
  ]);
  assert.deepEqual(byRule('style-prop'), ['color', 'padding']);
  assert.equal(report.inventory.totals.files, 2);
  assert.deepEqual(
    report.inventory.files.flatMap(file =>
      file.components.map(({ name, category }) => [name, category]),
    ),
    [
      ['Screen', 'violating'],
      ['renderBad', 'violating'],
      ['renderGood', 'clean'],
      ['Layout', 'clean'],
    ],
  );
  assert.equal(report.inventory.totals['no-component'], 1);
});

test('treats container queries as layout but keeps other arbitrary values out', () => {
  const report = analyze({
    'pages/workspace/header.tsx': [
      'export const Header = () => <nav className="@container/crumbs @container flex">',
      '  <span className="hidden @min-[10rem]/crumbs:flex @max-[2.5rem]:hidden @2xl:grid-cols-2" />',
      '  <span className="@min-[10px]/crumbs:flex @min-[10rem]:bg-accent max-[1199px]:relative @container!" />',
      '</nav>;',
    ].join('\n'),
  });
  assert.deepEqual(
    report.violations
      .filter(item => item.rule === 'class-allowlist')
      .map(item => item.token),
    [
      '@min-[10px]/crumbs:flex',
      '@min-[10rem]:bg-accent',
      'max-[1199px]:relative',
      '@container!',
    ],
  );
});

test('allows only the two exact native exceptions', () => {
  const report = analyze({
    'widgets/conversation/index.tsx': [
      'declare const session: { id: string }, announcement: string;',
      'export const Conversation = () => <><p key={session.id} role="status" className="sr-only">{announcement}</p>',
      '<button role="status" className="sr-only" /></>;',
    ].join('\n'),
    'features/attach-files/attach-button.tsx': [
      'declare const input: unknown;',
      'export const AttachButton = () => <><input ref={input} type="file" multiple hidden tabIndex={-1} aria-hidden="true" onChange={() => {}} />',
      '<input type="file" hidden={false} /></>;',
    ].join('\n'),
    'features/other/index.tsx':
      'export const Other = () => <input type="file" hidden />;',
  });
  assert.deepEqual(
    report.violations.map(({ file, line, rule }) => [file, line, rule]),
    [
      ['features/attach-files/attach-button.tsx', 3, 'raw-element'],
      ['features/other/index.tsx', 1, 'raw-element'],
      ['widgets/conversation/index.tsx', 3, 'raw-element'],
    ],
  );
});

test('counts variants by symbol and checks literal and default specimens in catalog stories', () => {
  const report = analyze(
    {
      'shared/ui/control.tsx': [
        'declare function cva(base: string, options: unknown): () => string;',
        'declare function memo<T>(value: T): T;',
        'const recipe = cva("rounded", { variants: { tone: { normal: "", danger: "", quiet: "" }, selected: { true: "", false: "" } }, defaultVariants: { tone: "normal", selected: false } });',
        'export const Control = memo(({ size = 1 }: { tone?: "normal" | "danger", size?: 1 | 2, selected?: boolean }) => <button className={recipe()}>{size}</button>);',
        'export function Missing() { return <button />; }',
        'export const Settings = { color: "red" };',
      ].join('\n'),
      'shared/ui/index.ts': 'export { Control } from "./control";',
      'entities/demo/badge.tsx':
        'export const Badge = () => <button className="bg-accent" style={{color: "red"}} />;',
      'features/demo/view.tsx': [
        'import { Control as Alias } from "../../shared/ui";',
        'import * as Ui from "../../shared/ui";',
        'declare const tone: "normal" | "danger";',
        'declare const size: 1 | 2;',
        'const Control = () => <span />;',
        'export const View = () => <><Alias /><Ui.Control tone={tone} size={size} /><Alias tone="danger" size={2} /><Control /></>;',
      ].join('\n'),
    },
    '## Components\n\n**Control** — a control.\n\n**Badge** — a badge.\n\nMissing is a word in prose.',
    {
      'demo.stories.tsx': [
        'import { Control } from "../../../fixture-renderer/shared/ui";',
        'import { Badge } from "../../../fixture-renderer/entities/demo/badge";',
        'declare const tone: "danger";',
        'const Specimens = () => <><Control /><Control tone={tone} size={2} /><Control {...{tone, size: 2}} /><Badge /><button className={tone} style={{color: "red"}} /></>;',
        'export default { title: "Catalog/Demo", component: Specimens };',
      ].join('\n'),
    },
  );
  const control = report.variantBudget.components.find(
    component => component.name === 'Control',
  );
  assert.equal(control.enumProps, 2);
  assert.equal(control.totalValues, 5);
  assert.deepEqual(
    Object.fromEntries(
      control.props.map(prop => [
        prop.name,
        prop.values.map(({ value, uses, catalog }) => [value, uses, catalog]),
      ]),
    ),
    {
      size: [
        [1, 2, 1],
        [2, 2, 1],
      ],
      tone: [
        ['danger', 2, 0],
        ['normal', 2, 1],
        ['quiet', 0, 0],
      ],
    },
  );
  assert.deepEqual(
    report.violations.map(({ rule, token }) => [rule, token]).sort(),
    [
      ['catalog-missing', 'Missing'],
      ['catalog-variant-missing', 'Control.tone="danger"'],
      ['catalog-variant-missing', 'Control.tone="quiet"'],
      ['doc-missing', 'Missing'],
      ['variant-underused', 'Control.tone="quiet"'],
    ],
  );
  assert.equal(report.inventory.totals.library, 3);
  assert.equal(report.inventory.totals.catalog, 1);
});

test('budgets library prop declarations through aliases and mapped types', () => {
  const report = analyze({
    'shared/lib/primitive-props.ts': [
      'export type NativeProps = { type?: "button" | "submit"; "aria-live"?: "polite" | "assertive" };',
      'export type PrimitiveProps = { orientation?: "horizontal" | "vertical" };',
    ].join('\n'),
    'entities/demo/appearance.ts': 'export type Appearance = { size?: 1 | 2 };',
    'shared/ui/control.tsx': [
      'import type { Appearance } from "../../entities/demo/appearance";',
      'import type { NativeProps, PrimitiveProps } from "../lib/primitive-props";',
      'type Props = Partial<NativeProps> & PrimitiveProps & Pick<Appearance, "size"> & { tone?: "quiet" | "loud"; pressed?: boolean };',
      'export const Control = (props: Props) => <button {...props} />;',
    ].join('\n'),
  });
  const [control] = report.variantBudget.components;
  assert.deepEqual(
    control.props.map(prop => prop.name),
    ['size', 'tone'],
  );
  assert.equal(control.totalValues, 4);
});

test('rejects dot separators between meta items outside host-formatted text', () => {
  const report = analyze({
    'widgets/meta/index.tsx': [
      'declare const count: number, label: string;',
      "export const joined = ['a', 'b'].join(' · ');",
      'export const template = `${count} files • ${label}`;',
      'export const Row = () => <span>Worked · {label}</span>;',
      "export const phrase = ['a', 'b'].join(', ');",
      "export const word = 'Mid·dot';",
    ].join('\n'),
    'features/new-thread/picker.tsx': "export const hint = 'Host · Local';",
    'widgets/scenario-registry/inbox/host-launch-text.ts':
      "export const launch = 'Folder · atlas-web';",
  });
  assert.deepEqual(
    report.violations
      .filter(item => item.rule === 'meta-separator')
      .map(item => [item.file, item.token]),
    [
      ['features/new-thread/picker.tsx', 'Host · Local'],
      ['widgets/meta/index.tsx', '·'],
      ['widgets/meta/index.tsx', 'files •'],
      ['widgets/meta/index.tsx', 'Worked ·'],
    ],
  );
});
