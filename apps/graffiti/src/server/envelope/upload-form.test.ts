import { AppErrorCode } from '@graffiti/lib/errors/app-error';
import { describe, expect, it } from 'vite-plus/test';
import { z } from 'zod';

import { parseEnvelopeUploadForm, parseEnvelopeUploadPayload } from './upload-form';

const formOf = (entries: Record<string, string>) => {
  const form = new FormData();

  for (const [key, value] of Object.entries(entries)) {
    form.append(key, value);
  }

  return form;
};

const invalidBody = expect.objectContaining({
  code: AppErrorCode.INVALID_BODY,
});

describe('parseEnvelopeUploadForm', () => {
  it('refuses a body without a team', () => {
    expect(() => parseEnvelopeUploadForm(formOf({}))).toThrow(invalidBody);
    expect(() => parseEnvelopeUploadForm(formOf({ teamId: 'abc' }))).toThrow(invalidBody);
  });
});

describe('parseEnvelopeUploadPayload', () => {
  const schema = z.object({
    title: z.string().min(1),
  });

  it('reads the JSON payload against the schema', () => {
    expect(parseEnvelopeUploadPayload(formOf({ payload: '{"title":"Contract"}' }), schema)).toEqual({
      title: 'Contract',
    });
  });

  it('refuses a payload that is missing, not JSON or does not match', () => {
    expect(() => parseEnvelopeUploadPayload(formOf({}), schema)).toThrow(invalidBody);
    expect(() => parseEnvelopeUploadPayload(formOf({ payload: '{title' }), schema)).toThrow(invalidBody);
    expect(() => parseEnvelopeUploadPayload(formOf({ payload: '{"title":""}' }), schema)).toThrow(invalidBody);
  });
});
