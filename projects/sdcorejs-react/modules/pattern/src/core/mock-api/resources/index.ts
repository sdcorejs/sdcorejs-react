// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/mock-api/resources/index), MIT.
import type { PatternMockResource } from '../mock-api.model.js';
import { APPROVAL_RESOURCE } from './approval.resource.js';
import { CATEGORY_RESOURCE } from './category.resource.js';
import { CUSTOMER_ACTIVITY_RESOURCE } from './customer-profile.resource.js';
import { CUSTOMER_RESOURCE } from './customer.resource.js';
import { ORDER_RESOURCE } from './order.resource.js';
import { PARTNER_RESOURCE } from './partner.resource.js';
import { PRODUCT_RESOURCE } from './product.resource.js';
import { SETTINGS_RESOURCE } from './settings.resource.js';

// why: each resource is typed by its own record; the backend only needs the common shape.
const erase = (resource: object): PatternMockResource => resource as PatternMockResource;

/** Every collection the mock API serves. */
export const PATTERN_MOCK_RESOURCES: readonly PatternMockResource[] = [
  erase(PRODUCT_RESOURCE),
  erase(CUSTOMER_RESOURCE),
  erase(CUSTOMER_ACTIVITY_RESOURCE),
  erase(ORDER_RESOURCE),
  erase(APPROVAL_RESOURCE),
  erase(CATEGORY_RESOURCE),
  erase(PARTNER_RESOURCE),
  erase(SETTINGS_RESOURCE),
];
