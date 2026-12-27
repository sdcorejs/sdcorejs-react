import { useEffect, useState } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { useGenericRuntime } from '../registry/generic.provider.js';
import type { SdGenericResolvedSchema } from '../services/index.js';
import { messageOf } from '../services/message-of.js';

export interface GenericSchemaLoad {
  readonly resolved: SdGenericResolvedSchema | null;
  /** Message when there is no schema: an unknown module, or a failed request. */
  readonly error: string | null;
}

/** The effective schema of an entity, or null while it loads. A screen that opens later tries a failed load again. */
export function useGenericSchema(module: string, entity: string): GenericSchemaLoad | null {
  const { schemas, scope } = useGenericRuntime();
  const { t } = useSdI18n();
  const [answer, setAnswer] = useState<{ of: typeof schemas; load: GenericSchemaLoad }>();
  const missing = !scope.adapter(module);
  useEffect(() => {
    if (missing) return;
    let live = true;
    const settle = (load: GenericSchemaLoad) => {
      if (live) setAnswer({ of: schemas, load });
    };
    schemas.resolve(module, entity).then(
      (resolved) => settle({ resolved, error: null }),
      (error) => settle({ resolved: null, error: messageOf(error) }),
    );
    return () => {
      live = false;
    };
  }, [schemas, missing, module, entity]);
  if (missing) return { resolved: null, error: t('core.module.generic.error.adapter-missing', { module }) };
  if (answer?.of === schemas) return answer.load;
  const resolved = schemas.peek(module, entity);
  return resolved ? { resolved, error: null } : null;
}
