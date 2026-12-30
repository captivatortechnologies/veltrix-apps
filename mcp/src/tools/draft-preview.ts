import { z } from 'zod';
import type { VeltrixClient } from '../veltrix-client';
import { assertDraftTarget } from './app-target';
import { maxResultChars } from './helpers';

type Values = Record<string, unknown>;
const scalar = z.union([z.string(), z.number(), z.boolean()]);
const fieldSchema = z.object({
  key: z.string().min(1),
  label: z.string(),
  fieldType: z.enum(['text', 'textarea', 'select', 'number', 'checkbox', 'tags', 'multiselect',
    'remote-select', 'remote-multiselect', 'keyvalue', 'password', 'files']),
  defaultValue: z.unknown().optional(),
  required: z.boolean().optional(),
  options: z.array(z.object({ value: scalar })).optional(),
  visibleWhen: z.object({
    field: z.string(), equals: scalar.optional(), in: z.array(scalar).optional(), includes: scalar.optional(),
  }).optional(),
  validation: z.object({
    minLength: z.number().optional(), maxLength: z.number().optional(), min: z.number().optional(),
    max: z.number().optional(), pattern: z.string().optional(),
  }).optional(),
});
type Field = z.infer<typeof fieldSchema>;
const group = z.object({ name: z.string(), fields: z.array(fieldSchema) });
const template = z.object({
  toolType: z.string(),
  entityType: z.string(),
  item: z.object({
    groups: z.array(group).min(1),
    label: z.string(),
    identityField: z.string().optional(),
    repeatable: z.boolean(),
    minItems: z.number().int().nonnegative(),
    maxItems: z.number().int().positive().optional(),
  }).optional(),
  sections: z.array(group).min(1).optional(),
});

export async function readTemplate(client: VeltrixClient, appId: string, configTypeId: string) {
  const base = '/api/apps/' + encodeURIComponent(appId) + '/config-types/' + encodeURIComponent(configTypeId);
  const [canvas, defaults] = await Promise.all([client.get(base + '/canvas'), client.get(base + '/defaults')]);
  return { appId, configTypeId, canvas, defaults };
}

function visible(field: Field, values: Map<string, unknown>) {
  const rule = field.visibleWhen;
  if (!rule) return true;
  const value = values.get(rule.field);
  const equal = (a: unknown, b: unknown) => a != null && b != null && String(a) === String(b);
  if (rule.includes !== undefined) {
    return (Array.isArray(value) ? value : [value]).some((v) => equal(v, rule.includes));
  }
  if (rule.in) return rule.in.some((v) => equal(v, value));
  return rule.equals === undefined || equal(value, rule.equals);
}

const arrayTypes = new Set(['tags', 'files', 'multiselect', 'remote-multiselect', 'keyvalue']);
function normalize(field: Field, value: unknown) {
  if (arrayTypes.has(field.fieldType) && (value == null || value === '')) return [];
  if (field.fieldType === 'keyvalue' && value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).map(([key, entry]) => ({ key, value: entry }));
  }
  if (field.fieldType === 'number' && typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return value;
}

const isBlank = (v: unknown) => v == null || (typeof v === 'string' && !v.trim());
const confidential = (field: Field) =>
  field.fieldType === 'password' || /^(?:apiKey|secret|token|password|clientSecret|privateKey)$/i.test(field.key.replace(/[_-]/g, ''));

function checkValue(field: Field, value: unknown, warnings: Set<string>): string | undefined {
  const kind = field.fieldType;
  if (!arrayTypes.has(kind) && Array.isArray(value)) return 'Expected one value';
  if (isBlank(value) || (Array.isArray(value) && !value.length)) {
    return field.required ? 'Required field is empty' : undefined;
  }
  if (kind === 'files') return 'Use the portal for file inputs';
  if (arrayTypes.has(kind)) {
    if (!Array.isArray(value)) return 'Expected a list';
    if (kind === 'keyvalue') {
      if (value.some((row) => typeof row?.key !== 'string' || !row.key.trim() || typeof row.value !== 'string')) {
        return 'Use key and value string pairs';
      }
    } else if (value.some((v) => isBlank(v) || !scalar.safeParse(v).success)) return 'Expected nonempty list entries';
  }
  if (kind === 'checkbox' && typeof value !== 'boolean') return 'Expected true or false';
  if (kind === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) return 'Expected a finite number';
  if ((kind === 'text' || kind === 'textarea') && typeof value !== 'string') return 'Expected text';
  if ((kind === 'select' || kind === 'remote-select') && !scalar.safeParse(value).success) return 'Expected one value';
  if ((kind === 'select' || kind === 'multiselect') && field.options?.length) {
    const allowed = new Set(field.options.map((opt) => String(opt.value)));
    if ((Array.isArray(value) ? value : [value]).some((v) => !allowed.has(String(v)))) return 'Unknown option';
  }
  if (kind.startsWith('remote-')) warnings.add('Remote choices require verification in Veltrix.');
  const rules = field.validation;
  if (!rules) return;
  if (typeof value === 'number') {
    if (rules.min !== undefined && value < rules.min) return 'Minimum value is ' + rules.min;
    if (rules.max !== undefined && value > rules.max) return 'Maximum value is ' + rules.max;
  }
  if (typeof value === 'string' || Array.isArray(value)) {
    if (rules.minLength !== undefined && value.length < rules.minLength) return 'Minimum length is ' + rules.minLength;
    if (rules.maxLength !== undefined && value.length > rules.maxLength) return 'Maximum length is ' + rules.maxLength;
  }
  // Template patterns come from third-party apps. Do not execute arbitrary expressions on the MCP event loop.
  if (rules.pattern) warnings.add('Review the format rule for ' + field.key + ' in the template.');
}

interface PreviewInput {
  appId: string;
  configTypeId: string;
  name: string;
  description?: string;
  items: Values[];
}

export async function previewDraft(client: VeltrixClient, input: PreviewInput) {
  const { appId, configTypeId, name, description, items } = input;
  await assertDraftTarget(client, appId, configTypeId);
  const source = await readTemplate(client, appId, configTypeId);
  const parsed = template.safeParse(source.canvas);
  const defaults = z.record(z.string(), z.unknown()).safeParse(source.defaults);
  if (!parsed.success || !defaults.success) throw new Error('Unsupported canvas template or defaults.');
  const { toolType, entityType, item, sections } = parsed.data;
  if (toolType !== appId || entityType !== configTypeId || !!item === !!sections) {
    throw new Error('The template does not identify the requested configuration type unambiguously.');
  }

  const errors: { path: string; message: string }[] = [];
  const warnings = new Set<string>();
  const min = item?.minItems ?? sections!.length;
  const max = item ? (item.repeatable ? item.maxItems : 1) : sections!.length;
  if (items.length < min || (max !== undefined && items.length > max)) {
    errors.push({ path: 'items', message: 'Expected at least ' + min + (max === undefined ? '' : ' and at most ' + max) + ' items' });
  }

  const preview = errors.length ? [] : items.map((values, order) => {
    // The portal flattens all field groups of one item into a single API section.
    // A legacy sections template has one values object per declared section.
    const legacy = sections?.[order];
    const fields = (item?.groups ?? [legacy!]).flatMap((g) => g.fields);
    const seeds = legacy ? defaults.data[legacy.name] : defaults.data;
    const fallback: Values = seeds && typeof seeds === 'object' ? seeds as Values : {};
    const merged = new Map<string, unknown>();
    const path = 'items[' + order + ']';
    for (const field of fields) {
      const { key } = field;
      if (merged.has(key)) throw new Error('The template declares a field twice.');
      const raw = Object.hasOwn(values, key) ? values[key] : Object.hasOwn(fallback, key) ? fallback[key] : field.defaultValue ?? '';
      merged.set(key, normalize(field, raw));
    }
    for (const key of Object.keys(values)) {
      if (!merged.has(key)) errors.push({ path: path + '.' + key, message: 'Unknown field' });
    }
    const output = [];
    for (const field of fields) {
      const { key, label, fieldType, required = false } = field;
      const value = merged.get(key);
      const fieldPath = path + '.' + key;
      const shown = visible(field, merged);
      const protectedField = confidential(field);
      if (!shown) {
        if (Object.hasOwn(values, key)) errors.push({ path: fieldPath, message: 'Field is hidden by another choice' });
      } else if (protectedField) {
        if (required || !isBlank(value)) errors.push({ path: fieldPath, message: 'Set confidential fields in the portal' });
      } else {
        const error = checkValue(field, value, warnings);
        if (error) errors.push({ path: fieldPath, message: error });
      }
      // The editor restores metadata for saved keys only. Keep conditional fields
      // so changing the controlling choice later can reveal them in the portal.
      output.push({ key, label, fieldType, required, value: protectedField ? '' : value, order: output.length });
    }
    const identity = output.find((f) => f.key === item?.identityField)?.value;
    const displayName = typeof identity === 'string' && identity.trim() ? identity : item?.label + ' ' + (order + 1);
    return { name: legacy?.name ?? displayName, order, fields: output };
  });

  const result = {
    status: errors.length ? 'needs_input' : 'ready_for_draft',
    saved: false,
    appValidation: 'Run veltrix_validate_canvas after saving the draft.',
    errors, warnings: [...warnings],
    ...(errors.length ? {} : { draft: { appId, configTypeId, name, description, sections: preview } }),
  };
  if (JSON.stringify(result, null, 2).length > maxResultChars()) {
    throw new Error('Preview exceeds the MCP response limit. Reduce the number of items and preview again.');
  }
  return result;
}
