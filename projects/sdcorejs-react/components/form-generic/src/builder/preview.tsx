// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/preview/preview), MIT.
import { useRef, useState } from 'react';
import { sdSafeHtml } from '../../../../pipes/index.js';
import { SdButton } from '../../../button/index.js';
import {
  GlyphCircleAlert,
  GlyphCircleCheck,
  GlyphEye,
  GlyphFlaskConical,
  GlyphPencil,
  GlyphRotateCcw,
  GlyphTriangleAlert,
} from '../../../icon/src/lucide.js';
import { SdFormRender } from '../render/form-render.component.js';
import type { SdFormRenderRef } from '../render/form-render.model.js';
import { useBuilderText, useBuilderValue } from './state/builder-context.js';

interface Result {
  readonly invalidFields: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

/**
 * The form as it will run, with test data that never goes into the schema. A check stays here: nothing is submitted, saved
 * or uploaded. The device decides the layout, not the width of the frame, so its rows are those of the canvas.
 */
export function Preview() {
  const { tx } = useBuilderText();
  const schema = useBuilderValue((s) => s.schema());
  const viewport = useBuilderValue((s) => s.state.viewport);
  const form = useRef<SdFormRenderRef>(null);
  const [session, setSession] = useState(0);
  const [viewed, setViewed] = useState(false);
  const [value, setValue] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<Result | null>(null);
  const check = useRef(0);
  const empty = !schema.navigation && !schema.pages[0]?.elements.length;

  /** A result belongs to the data it checked. */
  function discard() {
    check.current += 1;
    setResult(null);
  }
  async function validate() {
    const mine = ++check.current;
    const answer = await form.current?.validate();
    if (!answer || mine !== check.current) return;
    const { error, warning } = answer.messages;
    setResult({ invalidFields: !form.current?.form.valid, errors: error, warnings: warning });
  }
  const message = (kind: 'error' | 'warning', text: string, index: number) => (
    <div key={kind + index} className="sd-form-builder__message" data-kind={kind}>
      {kind === 'error' ? <GlyphCircleAlert /> : <GlyphTriangleAlert />}
      {/* A validator of the application may answer with HTML. */}
      <div dangerouslySetInnerHTML={sdSafeHtml(text)} />
    </div>
  );

  return (
    <div className="sd-form-builder__preview">
      <div className="sd-form-builder__preview-bar">
        <span className="sd-form-builder__note">
          <GlyphFlaskConical />
          {tx('preview.note')}
        </span>
        <span className="sd-form-builder__buttons">
          <SdButton
            type="text"
            size="sm"
            prefixIcon={viewed ? <GlyphPencil /> : <GlyphEye />}
            title={tx(viewed ? 'preview.edit-mode' : 'preview.view-mode')}
            onClick={() => {
              setViewed(!viewed);
              discard();
            }}
          />
          <SdButton
            type="outline"
            size="sm"
            prefixIcon={<GlyphRotateCcw />}
            title={tx('preview.reset')}
            onClick={() => {
              setValue({});
              setSession(session + 1);
              discard();
            }}
          />
          <SdButton
            type="fill"
            color="primary"
            size="sm"
            prefixIcon={<GlyphCircleCheck />}
            disabled={viewed || empty}
            title={tx('preview.validate')}
            onClick={() => void validate()}
          />
        </span>
      </div>
      <div className="sd-form-builder__stage">
        <div className="sd-form-builder__page" data-viewport={viewport} data-preview="true">
          {empty ? (
            <div className="sd-form-builder__none">{tx('preview.empty')}</div>
          ) : (
            <SdFormRender
              key={session}
              ref={form}
              schema={schema}
              value={value}
              onValueChange={(next) => {
                setValue(next);
                discard();
              }}
              viewed={viewed}
              breakpoint={viewport}
            />
          )}
        </div>
        {/* Always there, so that the first result is read out too. */}
        <div className="sd-form-builder__result" data-viewport={viewport} role="status">
          {result?.invalidFields && (
            <div className="sd-form-builder__message" data-kind="error">
              <GlyphCircleAlert />
              {tx('preview.invalid-fields')}
            </div>
          )}
          {result && !result.invalidFields && !result.errors.length && !result.warnings.length && (
            <div className="sd-form-builder__message" data-kind="success">
              <GlyphCircleCheck />
              {tx('preview.valid')}
            </div>
          )}
          {result?.errors.map((text, index) => message('error', text, index))}
          {result?.warnings.map((text, index) => message('warning', text, index))}
        </div>
      </div>
    </div>
  );
}
