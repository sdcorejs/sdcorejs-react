import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { it, expect } from 'vitest';
import { SdCoreProvider } from '../../core/index.js';
import { useSdDateTime } from './index.js';

function Clock() {
  const clock = useSdDateTime();
  return <output>{clock.timeZone + ' ' + clock.toFormat('1960-05-19T16:00:00Z', 'dd/MM/yyyy HH:mm')}</output>;
}
it('uses the closest provider, updates and server-renders without global state', () => {
  const example = (zone: string) => (
    <SdCoreProvider configuration={{ timeZone: zone }}>
      <Clock />
      <SdCoreProvider configuration={{ timeZone: 'Asia/Bangkok' }}>
        <Clock />
      </SdCoreProvider>
    </SdCoreProvider>
  );
  const { rerender } = render(example('UTC'));
  expect(screen.getByText('UTC 19/05/1960 16:00')).toBeTruthy();
  rerender(example('Asia/Ho_Chi_Minh'));
  expect(screen.getByText('Asia/Ho_Chi_Minh 20/05/1960 00:00')).toBeTruthy();
  expect(screen.getByText('Asia/Bangkok 19/05/1960 23:00')).toBeTruthy();
  expect(renderToString(example('UTC'))).toContain('UTC 19/05/1960 16:00');
});
