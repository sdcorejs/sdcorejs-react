// One component by its name, with the inputs, events and content that a scenario gives.
// For components whose templates are part of the comparison there is a demo of their own.
import {
  Component,
  effect,
  input,
  reflectComponentType,
  untracked,
  viewChild,
  ViewContainerRef,
  type ComponentRef,
  type Type,
} from '@angular/core';
import { FormGroup } from '@angular/forms';
import { SdAvatar, SdAvatarGroup } from '@sdcorejs/angular/components/avatar';
import { SdBadge, SdBadgePicker } from '@sdcorejs/angular/components/badge';
import { SdButton } from '@sdcorejs/angular/components/button';
import { SdCard } from '@sdcorejs/angular/components/card';
import { SdDataState } from '@sdcorejs/angular/components/data-state';
import { SdHighlight } from '@sdcorejs/angular/components/highlight';
import { SdInform } from '@sdcorejs/angular/components/inform';
import { SdModal } from '@sdcorejs/angular/components/modal';
import { SdOperator, SdOperatorGroup } from '@sdcorejs/angular/components/operator';
import { SdPreviewPdf, SdPreviewVideo } from '@sdcorejs/angular/components/preview';
import { SdQueryBar } from '@sdcorejs/angular/components/query-bar';
import { SdQueryBuilder } from '@sdcorejs/angular/components/query-builder';
import { SdSection } from '@sdcorejs/angular/components/section';
import { SdSideDrawer } from '@sdcorejs/angular/components/side-drawer';
import { SdAutocomplete } from '@sdcorejs/angular/forms/autocomplete';
import { SdRadio } from '@sdcorejs/angular/forms/radio';
import { SdSegmentedComponent } from '@sdcorejs/angular/forms/segmented';
import { SdSelect } from '@sdcorejs/angular/forms/select';
import { SdSwitch } from '@sdcorejs/angular/forms/switch';
import { SdTextarea } from '@sdcorejs/angular/forms/textarea';
import { SdTimeRange } from '@sdcorejs/angular/forms/time-range';
import { SdTreeSelect } from '@sdcorejs/angular/forms/tree-select';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a scenario sends plain data for any component
type Props = Record<string, any>;
type Slot = string | { button: string };

const pieces: Record<string, Type<unknown>> = {
  SdAutocomplete,
  SdAvatar,
  SdAvatarGroup,
  SdBadge,
  SdBadgePicker,
  SdButton,
  SdCard,
  SdDataState,
  SdHighlight,
  SdInform,
  SdModal,
  SdOperator,
  SdOperatorGroup,
  SdPreviewPdf,
  SdPreviewVideo,
  SdQueryBar,
  SdQueryBuilder,
  SdRadio,
  SdSection,
  SdSegmentedComponent,
  SdSelect,
  SdSideDrawer,
  SdSwitch,
  SdTextarea,
  SdTimeRange,
  SdTreeSelect,
};

@Component({ selector: 'parity-piece', template: '<ng-container #place />' })
export class Piece {
  readonly props = input.required<Props>();
  readonly tell = input.required<(name: string, value?: unknown) => void>();
  readonly change = input.required<(name: string, value: unknown) => void>();
  protected readonly place = viewChild.required('place', { read: ViewContainerRef });
  readonly form = new FormGroup({});
  #piece?: ComponentRef<unknown>;
  readonly held = () => this.#piece?.instance as Props | undefined;

  constructor() {
    effect(() => {
      const { is, tell: names = [], form, slots = {}, ...inputs } = this.props();
      const place = this.place();
      untracked(() => {
        const piece = (this.#piece ??= this.#create(place, is, names, slots));
        for (const [name, value] of Object.entries(inputs))
          // Only the page of React needs to be told to hold on to the component.
          if (name !== 'held') piece.setInput(name, value);
        if (form) piece.setInput('form', this.form);
      });
    });
  }

  #create(place: ViewContainerRef, name: string, names: string[], slots: Record<string, Slot>) {
    const type = pieces[name]!;
    const mirror = reflectComponentType(type)!;
    const selector = (slot: string) =>
      slot === 'children' ? '*' : `[sd${slot[0]!.toUpperCase()}${slot.slice(1)}]`;
    const filled = new Map(Object.entries(slots).map(([slot, content]) => [selector(slot), content]));
    const piece = place.createComponent(type, {
      projectableNodes: mirror.ngContentSelectors.map((slot) => {
        const content = filled.get(slot);
        return content === undefined ? [] : [this.#node(content)];
      }),
    });
    for (const { propName, templateName } of mirror.outputs) {
      if (!names.includes(templateName)) continue;
      (piece.instance as Props)[propName].subscribe((value: unknown) => {
        const plain = value instanceof Event ? 'event ' + value.type : value;
        const base = templateName.endsWith('Change') ? templateName.slice(0, -6) : '';
        this.tell()(templateName, plain);
        if (base && base in this.props()) this.change()(base, value);
      });
    }
    return piece;
  }
  #node(content: Slot): Node {
    if (typeof content === 'string') return document.createTextNode(content);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = content.button;
    button.addEventListener('click', () => this.tell()(content.button));
    return button;
  }
}
