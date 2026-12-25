// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/pages/configuration), MIT.
import { useEffect, useRef, useState } from 'react';
import { SdButton } from '../../../../components/button/index.js';
import { SdDataState } from '../../../../components/data-state/index.js';
import { GlyphArrowLeft, GlyphSave } from '../../../../components/icon/src/lucide.js';
import { SdInform } from '../../../../components/inform/index.js';
import { SdTab, SdTabGroup } from '../../../../components/tab/index.js';
import { useSdI18n } from '../../../../core/index.js';
import { useSdNotify } from '../../../../services/notify/index.js';
import { SdPage } from '../../../layout/index.js';
import { ConfigurationForm } from '../components/configuration-form.js';
import { ConfigurationGeneral } from '../components/configuration-general.js';
import { ConfigurationImport } from '../components/configuration-import.js';
import { ConfigurationList } from '../components/configuration-list.js';
import type { SdGenericSchema, SdGenericSchemaIssue } from '../models/index.js';
import { useGenericRuntime } from '../registry/generic.provider.js';
import type { GenericGo } from '../routes/use-generic-go.js';
import { useGenericSchema } from '../routes/use-generic-schema.js';
import { messageOf } from '../services/message-of.js';
import { GenericHeading } from './generic-heading.js';

export interface GenericConfigurationPageProps {
  module: string;
  entity: string;
  go: GenericGo;
}

/** Where an administrator changes the screens of one entity. The changes live here until they are saved. */
export default function GenericConfigurationPage({ module, entity, go }: GenericConfigurationPageProps) {
  const { schemas } = useGenericRuntime();
  const { t } = useSdI18n();
  const notify = useSdNotify();
  const load = useGenericSchema(module, entity);
  const resolved = load?.resolved;
  const [changed, setChanged] = useState<SdGenericSchema>();
  const [issues, setIssues] = useState<SdGenericSchemaIssue[]>([]);
  const [saving, setSaving] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    heading.current?.focus();
    return () => {
      alive.current = false;
    };
  }, []);

  const draft = changed ?? resolved?.schema;
  const update = (next: SdGenericSchema) => {
    setChanged(next);
    setIssues([]);
  };
  const save = async () => {
    if (!draft || saving) return;
    setSaving(true);
    try {
      const found = await schemas.save(module, entity, draft);
      setIssues(found);
      if (found.length) return notify.error(t('core.module.generic.configuration.save-blocked'));
      notify.success(t('core.module.generic.configuration.saved'));
      if (alive.current) go.list();
    } catch (error) {
      notify.error(messageOf(error));
    } finally {
      setSaving(false);
    }
  };
  const removed = resolved?.removed.join(', ');
  const added = resolved?.added.join(', ');
  return (
    <SdPage
      className="sd-generic-configuration"
      headerLeft={
        <div className="sd-generic__lead">
          <SdButton
            autoId="generic-back"
            type="text"
            prefixIcon={<GlyphArrowLeft />}
            tooltip={t('core.module.generic.action.back')}
            onClick={go.list}
          />
          <GenericHeading ref={heading}>
            {t('core.module.generic.configuration.title', { label: draft?.general.label ?? entity })}
          </GenericHeading>
        </div>
      }
      headerRight={
        draft && (
          <>
            <SdButton
              autoId="generic-configuration-cancel"
              title={t('core.module.generic.action.cancel')}
              onClick={go.list}
            />
            <SdButton
              autoId="generic-configuration-save"
              type="fill"
              color="primary"
              prefixIcon={<GlyphSave />}
              loading={saving}
              title={t('core.module.generic.action.save')}
              onClick={() => void save()}
            />
          </>
        )
      }
    >
      <div className="sd-generic__body">
        {!load && <SdDataState state="loading" compact />}
        {load?.error && <SdInform error title={load.error} />}
        {removed && (
          <SdInform warning title={t('core.module.generic.configuration.removed', { keys: removed })} />
        )}
        {added && <SdInform info title={t('core.module.generic.configuration.added', { keys: added })} />}
        {!!issues.length && (
          <SdInform
            error
            autoId="generic-configuration-issues"
            title={t('core.module.generic.configuration.save-blocked')}
          >
            <ul className="sd-generic__failures">
              {issues.map(({ path, message }, index) => (
                <li key={index}>{path + ': ' + message}</li>
              ))}
            </ul>
          </SdInform>
        )}
        {draft && resolved && (
          <SdTabGroup preserveContent autoId="generic-configuration">
            <SdTab label={t('core.module.generic.configuration.tab.general')}>
              <ConfigurationGeneral schema={draft} base={resolved.base} onSchemaChange={update} />
            </SdTab>
            <SdTab label={t('core.module.generic.configuration.tab.list')}>
              <ConfigurationList schema={draft} onSchemaChange={update} />
            </SdTab>
            <SdTab label={t('core.module.generic.configuration.tab.form')}>
              <ConfigurationForm schema={draft} onSchemaChange={update} />
            </SdTab>
            <SdTab label={t('core.module.generic.configuration.tab.import')}>
              <ConfigurationImport schema={draft} onSchemaChange={update} />
            </SdTab>
          </SdTabGroup>
        )}
      </div>
    </SdPage>
  );
}
