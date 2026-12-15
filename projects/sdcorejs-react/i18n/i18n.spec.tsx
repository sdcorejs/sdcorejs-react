import { describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, renderHook, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { Empty } from 'antd';
import { SdCoreProvider } from '../core/index.js';
import { I18N_MESSAGES, isI18nKey, useSdI18n, type I18nKey } from './index.js';

function Labels() {
  const { locale, t } = useSdI18n();
  return <p>{[locale, t('core.common.cancel'), t('core.form.select.clear')].join('|')}</p>;
}

describe('Core catalogs', () => {
  it.each([
    ['vi', 'Mở trong tab mới', 'Thêm tùy chọn'],
    ['en', 'Open in new tab', 'More options'],
    ['ja', '新しいタブで開く', 'その他のオプション'],
    ['ko', '새 탭에서 열기', '옵션 더보기'],
    ['zh', '在新标签页中打开', '更多选项'],
  ] as const)('resolves both PDF toolbar labels in %s', (language, open, more) => {
    const { result } = renderHook(useSdI18n, {
      wrapper: ({ children }) => <SdCoreProvider configuration={{ language }}>{children}</SdCoreProvider>,
    });
    expect(result.current.t('core.component.preview-pdf.open-new-tab')).toBe(open);
    expect(result.current.t('core.component.preview-pdf.more')).toBe(more);
  });

  it.each([
    ['vi', 'vi-VN', 'Hủy', 'Xóa', 'Trống'],
    ['en', 'en-US', 'Cancel', 'Clear', 'No data'],
    ['ja', 'ja-JP', 'キャンセル', 'クリア', 'データがありません'],
    ['ko', 'ko-KR', '취소', '지우기', '데이터 없음'],
    ['zh', 'zh-CN', '取消', '清除', '暂无数据'],
  ] as const)('matches canonical keys and Ant locale for %s', (language, locale, cancel, clear, empty) => {
    const catalog = I18N_MESSAGES[language];
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(I18N_MESSAGES.en).sort());
    expect(Object.isFrozen(catalog)).toBe(true);
    const app = (
      <SdCoreProvider configuration={{ language }}>
        <Labels />
        <Empty />
      </SdCoreProvider>
    );
    render(app);
    const text = [locale, cancel, clear].join('|');
    expect(screen.getByText(text)).toBeDefined();
    expect(screen.getByText(empty, { selector: 'div', exact: true })).toBeVisible();
    const html = renderToString(app);
    expect(html).toContain(text);
    expect(html).toContain(empty);
  });

  it('checks dynamic keys, returns missing IDs and preserves unbound placeholders', () => {
    const { result } = renderHook(useSdI18n);
    const { t } = result.current;
    expect(isI18nKey('core.form.input.minlength')).toBe(true);
    expect(isI18nKey('toString')).toBe(false);
    expect(t('core.test.greet')).toBe('Xin chào {name}');
    expect(t('core.test.greet', { other: 'nothing' })).toBe('Xin chào {name}');
    expect(t('core.form.input.maxlength', { max: 0 })).toBe('Số ký tự tối đa: 0');
    // @ts-expect-error The runtime fallback also protects untyped callers.
    expect(t('core.missing.xyz')).toBe('core.missing.xyz');
    // @ts-expect-error Inherited properties are not translations.
    expect(t('constructor')).toBe('constructor');
  });

  it('preserves a custom language in a nested scope, including empty values', () => {
    const key: I18nKey = 'core.form.select.clear';
    const catalog = Object.freeze({ 'core.common.cancel': 'Annuler' });
    render(
      <SdCoreProvider configuration={{ language: () => catalog }}>
        <Labels />
        <SdCoreProvider configuration={{ translations: { vi: { [key]: '' } } }}>
          <Labels />
        </SdCoreProvider>
        <SdCoreProvider configuration={{ language: 'en' }}>
          <Labels />
        </SdCoreProvider>
      </SdCoreProvider>,
    );
    expect(screen.getByText('vi-VN|Annuler|Xóa')).toBeDefined();
    expect(screen.getByText('vi-VN|Annuler|')).toBeDefined();
    expect(screen.getByText('en-US|Cancel|Clear')).toBeDefined();
    expect(I18N_MESSAGES.vi[key]).toBe('Xóa');
  });

  it('replaces repeated tokens as plain text without interpreting replacement syntax', () => {
    const { result } = renderHook(useSdI18n, {
      wrapper: ({ children }) => (
        <SdCoreProvider
          configuration={{
            language: 'en',
            translations: { en: { 'core.test.greet': '{name} {name} {more} {constructor}' } },
          }}
        >
          {children}
        </SdCoreProvider>
      ),
    });
    expect(result.current.t('core.test.greet', { name: '$&' })).toBe('$& $& {more} {constructor}');
  });

  it('falls back to Vietnamese when a custom factory fails or input is unsupported', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fail = () => {
      throw new Error('bad catalog');
    };
    const app = render(
      <SdCoreProvider configuration={{ language: fail }}>
        <Labels />
      </SdCoreProvider>,
    );
    expect(warn).toHaveBeenCalledWith('[I18n] Custom language fn threw:', expect.any(Error));
    expect(screen.getByText('vi-VN|Hủy|Xóa')).toBeDefined();
    app.rerender(
      // @ts-expect-error Validate fallback for JavaScript consumers.
      <SdCoreProvider configuration={{ language: 'fr' }}>
        <Labels />
      </SdCoreProvider>,
    );
    expect(screen.getByText('vi-VN|Hủy|Xóa')).toBeDefined();
  });
});
