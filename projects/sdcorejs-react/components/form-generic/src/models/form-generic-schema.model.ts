// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/models/form-generic-schema.model), MIT.
import type { Color, Filter } from '@sdcorejs/utils/models';
import type { SdFormGenericButton, SdFormGenericStatic } from './form-generic-element.model.js';
import type { SdFormGenericField } from './form-generic-field.model.js';

/**
 * The schema of a generic form, version 1. JSON that the owner stores.
 *
 * The grammar is fixed: form → pages → (group | element). A group holds elements only and no other group.
 * A form with one page still stores `pages: [ … ]` with one item.
 */
export interface SdFormGenericSchema {
  pages: SdFormGenericPage[];
  /** Tabs or steps across visible pages. Absent preserves first-page rendering. */
  navigation?: SdFormGenericNavigation;
  /** Variables that the owner supplies. They share one set of keys with the fields. */
  variables?: SdFormGenericVariable[];
  /** Form-level validations, run by `validate()`. */
  validations?: SdFormGenericValidation[];
}

/** Steps default to `linear: false`; linear forward navigation validates visible predecessor fields. */
export type SdFormGenericNavigation = { type: 'tabs' } | { type: 'steps'; linear?: boolean };

/** The conditions of a page or group. */
export interface SdFormGenericVisibilityRules {
  visible?: Filter;
  hidden?: Filter;
}

export interface SdFormGenericPage {
  id: string;
  /** Page title: tab/step label, and the page name in the builder. */
  label?: string;
  /** Plain text shown at the top of the page content while filling in the form. */
  description?: string;
  icon?: string;
  rules?: SdFormGenericVisibilityRules;
  elements: SdFormGenericPageElement[];
}

export type SdFormGenericPageElement = SdFormGenericGroup | SdFormGenericElement;

/** A group always takes a full row and holds elements only. */
export interface SdFormGenericGroup {
  id: string;
  type: 'group';
  label: string;
  icon?: string;
  color?: Color;
  collapsible?: boolean;
  hidden?: boolean;
  rules?: SdFormGenericVisibilityRules;
  elements: SdFormGenericElement[];
}

/**
 * An element of the grid: a field, a static element or a button. Later versions add members and never change
 * the existing ones. The renderer skips a type it does not know; the builder keeps it.
 */
export type SdFormGenericElement = SdFormGenericField | SdFormGenericStatic | SdFormGenericButton;

export interface SdFormGenericVariable {
  key: string;
  label: string;
}

export type SdFormGenericAlert = 'error' | 'warning';

export interface SdFormGenericFilterValidation {
  type: 'filter';
  /** Shows `message` when the filter is true. */
  filter: Filter;
  message: string;
  alert: SdFormGenericAlert;
}

export interface SdFormGenericFunctionValidation {
  type: 'function';
  /** The id of a validator registered in the configuration. */
  validator: string;
  alert: SdFormGenericAlert;
}

export type SdFormGenericValidation = SdFormGenericFilterValidation | SdFormGenericFunctionValidation;
