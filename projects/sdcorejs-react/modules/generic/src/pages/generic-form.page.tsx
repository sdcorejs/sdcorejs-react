// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/pages/form), MIT.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SdButton } from '../../../../components/button/index.js';
import { SdDataState } from '../../../../components/data-state/index.js';
import {
  SD_FORM_GENERIC_CONFIGURATION,
  SdFormRender,
  type SdFormRenderRef,
} from '../../../../components/form-generic/index.js';
import { GlyphArrowLeft, GlyphPencil, GlyphSave } from '../../../../components/icon/src/lucide.js';
import { SdInform } from '../../../../components/inform/index.js';
import { SdSideDrawer } from '../../../../components/side-drawer/index.js';
import { useSdI18n } from '../../../../core/index.js';
import { useSdNotify } from '../../../../services/notify/index.js';
import { SdPage } from '../../../layout/index.js';
import { sdGenericBuildForm, sdGenericRenderTitle } from '../core/index.js';
import type {
  SdGenericActionContext,
  SdGenericCustomAction,
  SdGenericDisplay,
  SdGenericFormAction,
  SdGenericRecord,
  SdGenericSchema,
} from '../models/index.js';
import { useGenericRuntime } from '../registry/generic.provider.js';
import type { GenericGo } from '../routes/use-generic-go.js';
import type { SdGenericAccess } from '../services/index.js';
import { messageOf } from '../services/message-of.js';
import { GenericHeading } from './generic-heading.js';
import { visibleActions } from './generic-list.table.js';

export interface GenericFormPageProps {
  schema: SdGenericSchema;
  action: SdGenericFormAction;
  id: string | undefined;
  display: SdGenericDisplay;
  access: SdGenericAccess;
  go: GenericGo;
  /** The list shows old rows now. */
  onChanged: () => void;
}

/** Create, show or change one record: a page in place of the list, or a drawer over it. */
export function GenericFormPage({
  schema,
  action,
  id,
  display,
  access,
  go,
  onChanged,
}: GenericFormPageProps) {
  const { scope, data, forms } = useGenericRuntime();
  const { t } = useSdI18n();
  const notify = useSdNotify();
  const [record, setRecord] = useState<SdGenericRecord | null>(null);
  const [value, setValue] = useState<SdGenericRecord>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(true);
  /** Goes up when an action asks for the record again. */
  const [reads, setReads] = useState(0);
  const renderer = useRef<SdFormRenderRef>(null);
  const heading = useRef<HTMLDivElement>(null);
  const viewed = action === 'detail';
  const onPage = display === 'page';
  /** An update saves only a record that was read. The empty form of a failed read would clear its fields. */
  const canSave = action === 'create' || record !== null;

  useEffect(() => {
    if (id === undefined) return;
    let live = true;
    data.detail(schema.module, schema.entity, id).then(
      (next) => {
        if (!live) return;
        setRecord(next);
        setValue(data.toFormValue(schema, next));
        setLoadError(null);
      },
      (error) => {
        if (live) setLoadError(messageOf(error));
      },
    );
    return () => {
      live = false;
    };
  }, [data, schema, id, reads]);
  useEffect(() => {
    // The page takes the place of the list the user came from. A drawer moves the focus itself.
    if (onPage) heading.current?.focus();
  }, [onPage]);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const formSchema = useMemo(() => sdGenericBuildForm(schema, action), [schema, action]);
  /** A drawer first closes, and then the address changes. */
  const close = () => (onPage ? go.list() : setOpen(false));
  const save = async () => {
    const form = renderer.current;
    if (!form || viewed || saving || !canSave) return;
    setSaving(true);
    try {
      if (!(await form.validate()).valid) return;
      await data.save(schema, action === 'create' ? 'create' : 'update', await form.upload(), id);
      notify.success(t('core.module.generic.save.success'));
      onChanged();
      // The user may be on another screen by now.
      if (alive.current) close();
    } catch (error) {
      notify.error(messageOf(error));
    } finally {
      setSaving(false);
    }
  };

  const read = useCallback(() => {
    onChanged();
    setReads((count) => count + 1);
  }, [onChanged]);
  const contextOf = (row: SdGenericRecord): SdGenericActionContext => ({ schema, row, reload: read });
  const run = async (custom: SdGenericCustomAction, row: SdGenericRecord) => {
    try {
      await custom.run(contextOf(row));
    } catch (error) {
      notify.error(messageOf(error));
    }
  };
  const custom =
    viewed && record
      ? visibleActions(scope.entity(schema.module, schema.entity)?.detailActions, contextOf(record), access)
      : [];

  const template = schema[action]?.title;
  const title = template
    ? sdGenericRenderTitle(template, record)
    : t(`core.module.generic.title.${action}`, { label: schema.general.label });
  const buttons = viewed ? (
    <>
      {record &&
        custom.map((item) => (
          <SdButton
            key={item.id}
            autoId={'generic-' + item.id}
            title={item.label}
            prefixIcon={item.icon}
            onClick={() => void run(item, record)}
          />
        ))}
      {access.allows('update') && (
        <SdButton
          autoId="generic-edit"
          type="fill"
          color="primary"
          prefixIcon={<GlyphPencil />}
          title={t('core.module.generic.action.update')}
          onClick={() => go.form('update', id)}
        />
      )}
    </>
  ) : (
    <>
      <SdButton autoId="generic-cancel" title={t('core.module.generic.action.cancel')} onClick={close} />
      <SdButton
        autoId="generic-save"
        type="fill"
        color="primary"
        prefixIcon={<GlyphSave />}
        loading={saving}
        disabled={!canSave}
        title={t('core.module.generic.action.save')}
        onClick={() => void save()}
      />
    </>
  );
  const form = canSave && !loadError;
  const body = loadError ? (
    <SdInform error autoId="generic-form-error" title={loadError} />
  ) : form ? (
    // The form starts when the record is there, so every field starts from its value.
    <SD_FORM_GENERIC_CONFIGURATION value={forms}>
      <SdFormRender
        ref={renderer}
        schema={formSchema}
        viewed={viewed}
        value={value}
        onValueChange={setValue}
      />
    </SD_FORM_GENERIC_CONFIGURATION>
  ) : (
    <SdDataState state="loading" compact />
  );
  if (!onPage)
    return (
      <SdSideDrawer
        width="640px"
        autoId="generic-form"
        title={title}
        open={open}
        onOpenChange={setOpen}
        onClosed={go.list}
        footer={<div className="sd-generic__buttons">{buttons}</div>}
      >
        {body}
      </SdSideDrawer>
    );
  return (
    <SdPage
      className="sd-generic-form"
      headerLeft={
        <div className="sd-generic__lead">
          <SdButton
            autoId="generic-back"
            type="text"
            prefixIcon={<GlyphArrowLeft />}
            tooltip={t('core.module.generic.action.back')}
            onClick={close}
          />
          <GenericHeading ref={heading}>{title}</GenericHeading>
        </div>
      }
      headerRight={buttons}
    >
      <div className="sd-generic__body">{form ? <div className="sd-generic__form">{body}</div> : body}</div>
    </SdPage>
  );
}
