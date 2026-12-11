import { describe, expect, it } from 'vitest';
import { errorsFrom, initialValue, isLocalizedSchema, toBody, type JsonSchema } from './form-values';

const localized: JsonSchema = { type: 'object', properties: { bn: { type: 'string' }, en: { type: 'string' }, hi: { type: 'string' }, sa: { type: 'string' } }, required: ['bn'] };
const schema: JsonSchema = {
  type: 'object',
  required: ['title', 'license'],
  properties: {
    title: localized,
    summary: { ...localized, nullable: true },
    license: { type: 'string' },
    attribution: { type: 'string', nullable: true },
    level: { type: 'string', enum: ['beginner', 'advanced'], default: 'beginner' },
    steps: { type: 'array', items: { type: 'object', properties: { text: localized, seconds: { type: 'integer' } } } },
  },
};

describe('form values', () => {
  it('recognises localized text objects', () => {
    expect(isLocalizedSchema(localized)).toBe(true);
    expect(isLocalizedSchema({ type: 'object', properties: { bn: { type: 'string' }, other: { type: 'string' } } })).toBe(false);
  });

  it('starts a form from schema defaults and required localized fields', () => {
    expect(initialValue(schema)).toEqual({ title: { bn: '' }, level: 'beginner' });
  });

  it('drops empty optional values and empty translations, nulls nullable ones', () => {
    const body = toBody(schema, {
      title: { bn: 'গায়ত্রী', en: '', hi: '  ' },
      summary: { bn: '' },
      license: 'CC-BY-SA-4.0',
      attribution: '',
      unknownField: 'ignored',
      steps: [{ text: { bn: 'শ্বাস নিন', en: '' }, seconds: 4 }],
    });
    expect(body).toEqual({ title: { bn: 'গায়ত্রী' }, summary: null, license: 'CC-BY-SA-4.0', attribution: null, steps: [{ text: { bn: 'শ্বাস নিন' }, seconds: 4 }] });
  });

  it('maps API validation issues to field errors', () => {
    expect(errorsFrom([{ path: ['title', 'bn'], message: 'Required' }, { path: [], message: 'ignored' }])).toEqual({ 'title.bn': 'Required' });
    expect(errorsFrom('nope')).toEqual({});
  });
});
