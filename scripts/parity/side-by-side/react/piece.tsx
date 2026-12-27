// One component by its name, with the properties, events and content that a scenario gives.
import { useEffect, useMemo, type ComponentType, type ReactNode } from 'react';
import * as lib from '@sdcorejs/react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a scenario sends plain data for any component
type Props = Record<string, any>;
type Slot = string | { button: string };

/** Events whose names an element of the page has too keep "Sd". */
const shared = ['sdChange', 'sdFocus', 'sdBlur', 'sdKeydown', 'sdPaste'];
const property = (event: string) => {
  const name = event.startsWith('sd') && !shared.includes(event) ? event.slice(2) : event;
  return 'on' + name[0]!.toUpperCase() + name.slice(1);
};

export function pieceOf(
  on: (name: string, value?: unknown) => void,
  patch: (props: Props) => void,
  hold: { current: Props | null },
) {
  const node = (slot: Slot): ReactNode =>
    typeof slot === 'string' ? (
      slot
    ) : (
      <button type="button" onClick={() => on(slot.button)}>
        {slot.button}
      </button>
    );
  return function Piece({ is, tell = [], form: withForm, slots = {}, held, ...props }: Props) {
    const form = lib.useSdForm();
    const Component = (lib as unknown as Record<string, ComponentType<Props>>)[is]!;
    useEffect(() => void Object.assign(window, { parityForm: form }), [form]);
    const content = useMemo(() => {
      // Angular has two places in a footer. React takes one node for both.
      const { footerLeft, footerRight, ...rest } = slots as Record<string, Slot>;
      return {
        ...Object.fromEntries(Object.entries(rest).map(([name, slot]) => [name, node(slot)])),
        ...((footerLeft || footerRight) && {
          footer: (
            <>
              {footerLeft && node(footerLeft)} {footerRight && node(footerRight)}
            </>
          ),
        }),
      };
    }, [slots]);
    const handlers = Object.fromEntries(
      (tell as string[]).map((name) => [
        property(name),
        (value: unknown) => {
          const base = name.endsWith('Change') ? name.slice(0, -6) : '';
          on(name, value instanceof Event ? 'event ' + value.type : value);
          if (base && base in props) patch({ [base]: value });
        },
      ]),
    );
    return (
      <Component
        {...props}
        {...content}
        {...handlers}
        {...(withForm && { form })}
        {...(held && { ref: hold })}
      />
    );
  };
}
