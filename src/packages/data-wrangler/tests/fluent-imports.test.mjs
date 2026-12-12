import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

// The control's manifest declares Fluent 9.46.2 (pcf/ChronaSchedulerSettings), the newest version a manifest may name, so
// the package imports from @fluentui/react-components only what 9.46.2 exports. The repository types against a newer
// Fluent, which would let a newer name through. Each name below was checked against the exports of
// @fluentui/react-components@9.46.2 (its dist/index.d.ts). Before adding a name, check it there the same way.
// InfoButton is not exported by 9.46.2: the page's info button is built from Popover (setupShell.tsx, Info).
const IN_9_46_2 = [
  'Badge', 'Breadcrumb', 'BreadcrumbButton', 'BreadcrumbDivider', 'BreadcrumbItem', 'Button', 'Checkbox', 'Combobox', 'ComboboxProps', 'Dialog', 'DialogSurface', 'Dropdown', 'Field',
  'FluentProvider', 'InfoLabel', 'Input', 'InputProps', 'LabelProps', 'Link', 'Menu', 'MenuDivider', 'MenuGroup', 'MenuGroupHeader', 'MenuItem', 'MenuList', 'MenuPopover', 'MenuTrigger',
  'MessageBar', 'MessageBarActions', 'MessageBarBody', 'MessageBarTitle', 'Option', 'OptionGroup', 'Popover', 'PopoverSurface', 'PopoverTrigger', 'Portal', 'Radio', 'RadioGroup',
  'Spinner', 'Switch', 'Tab', 'TabList', 'Table', 'TableBody', 'TableCell', 'TableHeader', 'TableHeaderCell', 'TableRow', 'Theme', 'Toast', 'ToastBody', 'ToastTitle',
  'ToastTrigger', 'Toaster', 'Tooltip', 'createFocusOutlineStyle', 'makeStyles', 'mergeClasses', 'shorthands', 'tokens', 'typographyStyles', 'useId', 'useToastController',
];

test('the package imports from Fluent only what the manifest’s Fluent version exports', () => {
  const src = new URL('../src/', import.meta.url);
  const used = new Set();
  for (const name of readdirSync(src)) {
    const text = readFileSync(new URL(name, src), 'utf8');
    // Every import from Fluent is a list of names: a namespace or default import would hide what is used.
    for (const line of text.matchAll(/^import [^\n]*from '@fluentui\/react-components';/gm)) assert.match(line[0], /^import (type )?\{[^}*]*\} from/, `${name}: ${line[0]}`);
    for (const found of text.matchAll(/^import (?:type )?\{([^}]*)\} from '@fluentui\/react-components';/gm)) {
      for (const one of found[1].split(',').map((part) => part.trim()).filter(Boolean)) used.add(one.replace(/^type /, '').split(' as ')[0]);
    }
  }
  assert.ok(used.size > 0, 'the modules import from Fluent');
  assert.deepEqual([...used].filter((name) => !IN_9_46_2.includes(name)), [], 'a name not checked against Fluent 9.46.2');
  assert.ok(!used.has('InfoButton'));
});
