// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/elements), MIT.
import { SdHref } from '../../../../directives/index.js';
import { SdButton } from '../../../button/index.js';
import { SdInform } from '../../../inform/index.js';
import type { SdFormGenericButton, SdFormGenericStatic } from '../models/form-generic-element.model.js';
import { sdButtonAppearance } from '../rules/form-generic-button.js';
import { sdFormGenericImageSrc, sdFormGenericLinkHref } from '../rules/form-generic-url.js';

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const noticeColors: readonly unknown[] = ['info', 'success', 'warning', 'error'];

/**
 * A heading, text, image, link, divider or notice, for the form and for the canvas of the builder. The schema is data:
 * its texts are shown as text, never as HTML, and only a safe address becomes a link or an image.
 */
export function StaticElement({ element }: { element: SdFormGenericStatic }) {
  switch (element.type) {
    case 'heading': {
      const level = [2, 3, 4].includes(element.level as number) ? (element.level as number) : 3;
      return (
        <div className="sd-form-render__heading" data-level={level} role="heading" aria-level={level}>
          {text(element.text)}
        </div>
      );
    }
    case 'paragraph':
      return <div className="sd-form-render__text">{text(element.text)}</div>;
    case 'quote': {
      const cite = text(element.cite).trim();
      return (
        <blockquote className="sd-form-render__quote">
          <div className="sd-form-render__text">{text(element.text)}</div>
          {cite && <cite className="sd-form-render__cite">{cite}</cite>}
        </blockquote>
      );
    }
    case 'image': {
      const src = sdFormGenericImageSrc(element.src);
      if (!src) return null;
      const caption = text(element.caption).trim();
      const width =
        typeof element.width === 'number' && Number.isFinite(element.width) && element.width > 0
          ? element.width
          : undefined;
      return (
        <figure className="sd-form-render__image">
          <img src={src} alt={text(element.alt)} style={{ width }} loading="lazy" />
          {caption && <figcaption className="sd-form-render__caption">{caption}</figcaption>}
        </figure>
      );
    }
    case 'link': {
      const href = sdFormGenericLinkHref(element.href);
      if (!href) return <span className="sd-form-render__link">{text(element.text)}</span>;
      const target = element.newTab === true ? '_blank' : '_self';
      return (
        <SdHref
          className="sd-form-render__link"
          url={href}
          {...(target === '_blank' && { target, rel: 'noopener noreferrer' })}
        >
          {text(element.text)}
        </SdHref>
      );
    }
    case 'divider':
      return <hr className="sd-form-render__divider" />;
    case 'notice':
      return (
        <div className="sd-form-render__notice">
          <SdInform
            color={noticeColors.includes(element.color) ? element.color : 'info'}
            title={text(element.title).trim() || undefined}
            description={text(element.text)}
          />
        </div>
      );
    default:
      return null;
  }
}

/** A button of the schema. What it does is up to the form. */
export function ButtonElement({
  button,
  disabled,
  busy,
  onPress,
}: {
  button: SdFormGenericButton;
  disabled?: boolean;
  /** Its own action is running. */
  busy?: boolean;
  onPress?: () => void;
}) {
  const look = sdButtonAppearance(button);
  return (
    <div className="sd-form-render__button" data-align={look.align}>
      <SdButton
        type={look.type}
        color={look.color}
        prefixIcon={look.prefixIcon ?? undefined}
        title={button.label}
        block={look.block}
        disabled={disabled}
        loading={busy}
        onClick={onPress}
      />
    </div>
  );
}
