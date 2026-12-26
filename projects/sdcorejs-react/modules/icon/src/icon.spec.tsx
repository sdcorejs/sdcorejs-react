import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { CalendarDays, Rocket } from 'lucide-react';
import { expect, it } from 'vitest';
import {
  normalizeSdLucideIcons,
  resolveSdIconConfig,
  SD_DATA_TYPE_ICON,
  SD_DATA_TYPE_LABEL_KEY,
  SD_DATA_TYPE_LUCIDE_ICONS,
  sdDataTypeIcon,
  SdIcon,
  SdIconProvider,
  type ISdIconConfiguration,
  type SdDataTypeIconKey,
  type SdIconProps,
  type SdLucideIconRegistrations,
} from '../index.js';
import { glyph } from '../../../components/icon/src/glyph.js';
import { SD_LUCIDE_ICONS } from '../../../components/icon/src/lucide-names.js';
import { SdSection } from '../../../components/section/index.js';
import { SdDataState } from '../../../components/data-state/index.js';
import { VI_MESSAGES } from '../../../i18n/locales/vi/index.js';

const draw = (props: SdIconProps, configuration?: ISdIconConfiguration) =>
  render(
    <SdIconProvider configuration={configuration}>
      <SdIcon {...props} />
    </SdIconProvider>,
  ).container.querySelector<HTMLElement>('.sd-icon');

it('draws Material and Lucide names with Lucide, at the size asked for', () => {
  expect(draw({ name: 'delete' })).toHaveAttribute('data-icon', 'trash-2');
  const icon = draw({ name: 'trash-2', size: 'lg' });
  expect(icon).toHaveAttribute('data-icon', 'trash-2');
  expect(icon?.style.getPropertyValue('--sd-icon-size')).toBe('24px');
  expect(icon).toHaveAttribute('aria-hidden', 'true');
  expect(icon).not.toHaveAttribute('role');
  expect(draw({ name: 'add' })?.style.getPropertyValue('--sd-icon-size')).toBe('20px');
  expect(draw({ name: 'add', size: '1.25rem' })?.style.getPropertyValue('--sd-icon-size')).toBe('1.25rem');
  expect(draw({ name: 'no-such-icon' })).toHaveAttribute('data-icon', 'unknown');
  // Names of object members are not icons.
  expect(draw({ name: 'constructor' })).toHaveAttribute('data-icon', 'unknown');
  for (const name of ['', '  ', null, undefined]) expect(draw({ name })).toBeNull();
});

it('names a meaningful icon', () => {
  draw({ name: 'lock', ariaLabel: 'Locked' });
  expect(screen.getByRole('img', { name: 'Locked' })).toBeInTheDocument();
});

it('takes a theme color, another color and a stroke', () => {
  expect(draw({ name: 'add', color: 'error' })).toHaveAttribute('data-color', 'error');
  const icon = draw({ name: 'add', color: 'rgb(1, 2, 3)', strokeWidth: 1.5, absoluteStrokeWidth: true });
  expect(icon).toHaveStyle({ color: 'rgb(1, 2, 3)' });
  expect(icon).not.toHaveAttribute('data-color');
  expect(icon?.querySelector('svg')).toHaveAttribute('stroke-width', '1.5');
  expect(icon?.querySelector('svg path')).toHaveAttribute('vector-effect', 'non-scaling-stroke');
});

it('draws a Material font, also for a Lucide name', () => {
  const icon = draw({ name: 'trash-2', fontSet: 'material-icons-outlined' });
  expect(icon?.querySelector('.material-icons-outlined')).toHaveTextContent('delete');
  expect(icon?.querySelector('svg')).toBeNull();
  const app = draw(
    { name: 'plus' },
    { defaultFontSet: 'material-icons', materialAliases: { plus: 'add_box' } },
  );
  expect(app?.querySelector('.material-icons')).toHaveTextContent('add_box');
});

it('uses registered icons and aliases in every component inside', () => {
  const { container } = render(
    <SdIconProvider
      configuration={{
        defaultShape: 'circle',
        lucideIcons: { rocket: Rocket },
        lucideAliases: { ship: 'rocket' },
        lucideConfig: { strokeWidth: 1.25 },
      }}
    >
      <SdSection title="Release" icon="ship" />
      <SdDataState state="empty" />
      <SdIconProvider configuration={{ defaultShape: 'none' }}>
        {glyph('rocket')}
        <SdSection title="Inner" icon="add" />
        <SdSection title="Own" icon="add" iconShape="square" />
      </SdIconProvider>
    </SdIconProvider>,
  );
  expect(container.querySelectorAll('.sd-glyph--rocket')).toHaveLength(2);
  expect(container.querySelector('.sd-glyph--rocket svg')).toHaveAttribute('stroke-width', '1.25');
  expect(
    [...container.querySelectorAll<HTMLElement>('.sd-section__icon')].map((node) => node.dataset.shape),
  ).toEqual(['circle', 'none', 'square']);
  expect(container.querySelector('.sd-data-state__symbol')).toHaveAttribute('data-icon-shape', 'circle');
});

it('registers icons by any spelling of their name', () => {
  const spellings: SdLucideIconRegistrations[] = [
    [CalendarDays, Rocket],
    { 'calendar-days': CalendarDays, rocket: Rocket },
    { CalendarDays, Rocket },
  ];
  for (const registrations of spellings)
    expect(normalizeSdLucideIcons(registrations)).toEqual({ calendardays: CalendarDays, rocket: Rocket });
  expect(normalizeSdLucideIcons()).toEqual({});
  const config = resolveSdIconConfig({ lucideAliases: { add: 'rocket' } });
  expect(config.lucideAliases).toMatchObject({ add: 'rocket', delete: 'trash-2' });
  expect(config).toMatchObject({ defaultFontSet: 'lucide', defaultShape: 'square' });
});

it('has a built-in icon and a name for every data type', () => {
  const keys = Object.keys(SD_DATA_TYPE_ICON) as SdDataTypeIconKey[];
  expect(keys).toHaveLength(22);
  const builtIn = new Set<unknown>(Object.values(SD_LUCIDE_ICONS));
  for (const icon of SD_DATA_TYPE_LUCIDE_ICONS) expect(builtIn.has(icon)).toBe(true);
  for (const key of keys) {
    expect(draw({ name: sdDataTypeIcon(key) })).not.toHaveAttribute('data-icon', 'unknown');
    expect(VI_MESSAGES).toHaveProperty([SD_DATA_TYPE_LABEL_KEY[key]]);
  }
  for (const key of ['constructor', 'no-such-type', '', null, undefined])
    expect(sdDataTypeIcon(key)).toBe('tune');
});
