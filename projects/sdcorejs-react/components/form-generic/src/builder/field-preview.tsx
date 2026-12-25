// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/canvas/field-preview), MIT.
import { memo, type ReactNode } from 'react';
import { StringUtilities } from '@sdcorejs/utils/fns';
import {
  GlyphBan,
  GlyphBraces,
  GlyphCalendar,
  GlyphChevronDown,
  GlyphCircleQuestionMark,
  GlyphClock,
  GlyphEyeOff,
  GlyphFileText,
  GlyphImage,
  GlyphImagePlus,
  GlyphPencilOff,
  GlyphRefreshCw,
  GlyphUpload,
  GlyphZap,
} from '../../../icon/src/lucide.js';
import { sdSafeHtml } from '../../../../pipes/index.js';
import { useFormGeneric } from '../configurations/form-generic.configuration.js';
import type { SdFormGenericOption, SdFormGenericRules } from '../models/form-generic-field.model.js';
import { SD_FORM_GENERIC_PASSWORD_MASK } from '../rules/form-generic-display.js';
import { sdNumberSuffix, sdTextSubtype } from '../presets/form-generic-presets.js';
import { ButtonElement, StaticElement } from '../render/elements.js';
import { sdFormGenericImageSrc } from '../rules/form-generic-url.js';
import { useBuilderText } from './state/builder-context.js';
import { isButton, isStatic, isUnknown, type BuilderItem } from './state/builder-document.js';

/** The parts of an element that a drawing reads. The type decides which of them it has. */
interface Drawn {
  readonly type: string;
  readonly subtype?: string;
  readonly label?: string;
  readonly placeholder?: string;
  readonly helperText?: string;
  readonly hidden?: boolean;
  readonly viewed?: boolean;
  readonly disabled?: boolean;
  readonly direction?: string;
  readonly accept?: string;
  readonly src?: unknown;
  readonly content?: string;
  readonly definition?: string;
  readonly variables?: Record<string, string>;
  readonly validation?: { readonly required?: boolean };
  readonly rules?: SdFormGenericRules;
  readonly options?: {
    readonly source?: string;
    readonly catalog?: string;
    readonly items?: readonly SdFormGenericOption[];
  };
}
const MAX_OPTIONS = 6;

function Chips({ item }: { item: Drawn }) {
  const { tx } = useBuilderText();
  const { rules } = item;
  const conditional = !!(rules?.visible || rules?.hidden || rules?.disabled || rules?.required);
  if (!item.hidden && !item.viewed && !item.disabled && !conditional) return null;
  return (
    <span className="sd-form-builder__chips">
      {item.hidden && (
        <span className="sd-form-builder__chip">
          <GlyphEyeOff />
          {tx('hidden')}
        </span>
      )}
      {item.viewed && (
        <span className="sd-form-builder__chip">
          <GlyphPencilOff />
          {tx('read-only')}
        </span>
      )}
      {item.disabled && (
        <span className="sd-form-builder__chip">
          <GlyphBan />
          {tx('disabled')}
        </span>
      )}
      {conditional && (
        <span className="sd-form-builder__chip" data-accent="true">
          <GlyphZap />
          {tx('conditional')}
        </span>
      )}
    </span>
  );
}

function Box({ item, icon, children }: { item: Drawn; icon?: ReactNode; children?: ReactNode }) {
  return (
    <div
      className="sd-form-builder__control"
      data-multiline={item.type === 'textarea' || undefined}
      data-disabled={item.disabled || undefined}
    >
      <span className="sd-form-builder__placeholder">{children || item.placeholder}</span>
      {icon}
    </div>
  );
}

function Control({ item, source }: { item: Drawn; source: BuilderItem }) {
  const { tx } = useBuilderText();
  const { service } = useFormGeneric();
  const { options } = item;
  const catalog =
    options?.source === 'catalog' ? service.catalog(options.catalog)?.label || options.catalog || '' : '';
  switch (item.type) {
    case 'number': {
      const suffix = sdNumberSuffix(source as never);
      return <Box item={item} icon={suffix && <span className="sd-form-builder__suffix">{suffix}</span>} />;
    }
    case 'select':
      return (
        <Box item={item} icon={<GlyphChevronDown />}>
          {item.placeholder || catalog}
        </Box>
      );
    case 'datetime':
      return (
        <Box item={item} icon={<GlyphCalendar />}>
          {item.placeholder || (item.subtype === 'datetime' ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy')}
        </Box>
      );
    case 'time':
      return (
        <Box item={item} icon={<GlyphClock />}>
          {item.placeholder || 'HH:mm'}
        </Box>
      );
    case 'json':
      return (
        <Box item={item} icon={<GlyphBraces />}>
          {'{ }'}
        </Box>
      );
    case 'chip-calendar':
      return <Box item={item} icon={<GlyphCalendar />} />;
    case 'radio': {
      const items = options?.source === 'static' && Array.isArray(options.items) ? options.items : [];
      if (!items.length)
        return (
          <div className="sd-form-builder__source">
            <GlyphRefreshCw />
            {catalog || tx('options.empty')}
          </div>
        );
      return (
        <div
          className="sd-form-builder__choices"
          data-direction={item.direction === 'column' ? 'column' : 'row'}
        >
          {items.slice(0, MAX_OPTIONS).map((option, index) => (
            <span key={index} className="sd-form-builder__choice">
              <span className="sd-form-builder__mark" data-shape="circle" />
              {option.label || option.value}
            </span>
          ))}
        </div>
      );
    }
    case 'upload': {
      const image = item.accept === 'image';
      return (
        <div className="sd-form-builder__upload">
          {image ? <GlyphImagePlus /> : <GlyphUpload />}
          {tx(image ? 'preview.upload-image' : 'preview.upload-file')}
        </div>
      );
    }
    default: {
      const password = item.type === 'textfield' && sdTextSubtype(source as never) === 'password';
      return <Box item={item}>{password && SD_FORM_GENERIC_PASSWORD_MASK}</Box>;
    }
  }
}

/**
 * How a field looks on the canvas: a drawing without a real control, so that a click opens nothing and a form with
 * hundreds of fields stays quick. Static elements and buttons are those of the form itself, but inert. The card around
 * it is the only control and has the name.
 */
export const FieldPreview = memo(function FieldPreview({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const drawn = item as unknown as Drawn;
  const { type } = drawn;
  const label = drawn.label || tx('untitled');
  if (isUnknown(item))
    return (
      <div className="sd-form-builder__drawing">
        <div className="sd-form-builder__caption">
          <span className="sd-form-builder__caption-text">{label}</span>
        </div>
        <div className="sd-form-builder__source">
          <GlyphCircleQuestionMark />
          {tx('unsupported')} · {type}
        </div>
      </div>
    );
  if (isStatic(item) || isButton(item))
    return (
      <div className="sd-form-builder__drawing">
        <Chips item={drawn} />
        <div inert>
          {isStatic(item) ? <StaticElement element={item} /> : <ButtonElement button={item} />}
          {type === 'image' && !sdFormGenericImageSrc(drawn.src) && (
            <div className="sd-form-builder__source" data-frame="true">
              <GlyphImage />
              {tx('preview.image-empty')}
            </div>
          )}
        </div>
      </div>
    );
  if (type === 'html')
    return (
      <div className="sd-form-builder__drawing" data-html="true">
        <Chips item={drawn} />
        {drawn.content ? (
          <div
            inert
            dangerouslySetInnerHTML={sdSafeHtml(
              StringUtilities.templateToDisplay(drawn.content, drawn.variables ?? {}),
            )}
          />
        ) : (
          <div className="sd-form-builder__source">
            <GlyphFileText />
            {drawn.definition || drawn.label}
          </div>
        )}
      </div>
    );
  const required = drawn.validation?.required;
  return (
    <div className="sd-form-builder__drawing">
      <div className="sd-form-builder__caption" data-checkbox={type === 'checkbox' || undefined}>
        {type === 'checkbox' && <span className="sd-form-builder__mark" />}
        <span className="sd-form-builder__caption-text">{label}</span>
        {type !== 'checkbox' && (required || drawn.rules?.required) && (
          <span className="sd-form-builder__required" data-conditional={!required || undefined}>
            *
          </span>
        )}
        <Chips item={drawn} />
      </div>
      {type !== 'checkbox' && <Control item={drawn} source={item} />}
      {drawn.helperText && <div className="sd-form-builder__helper">{drawn.helperText}</div>}
    </div>
  );
});
