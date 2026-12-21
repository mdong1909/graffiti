import { describe, expect, it } from 'vite-plus/test';

import { parseWebhookCallsPageId, webhookCallsPageId } from './calls-page-id';

describe('webhookCallsPageId', () => {
  it('gives the same id for the same filters, whatever the order of the events', () => {
    const first = webhookCallsPageId({
      webhookId: 'hook_1',
      events: ['document.sent', 'document.completed'],
    });
    const second = webhookCallsPageId({
      webhookId: 'hook_1',
      events: ['document.completed', 'document.sent', 'document.sent'],
    });

    expect(first).toBe(second);
  });

  it('answers null without a webhook', () => {
    expect(webhookCallsPageId({ page: 2 })).toBeNull();
  });
});

describe('parseWebhookCallsPageId', () => {
  it('reads back the filters an id was made from, with out-of-range paging reset', () => {
    const id = webhookCallsPageId({
      webhookId: 'hook_1',
      page: 0,
      perPage: 5000,
      status: 'FAILED',
      query: 'abc',
    });

    expect(parseWebhookCallsPageId(id ?? '')).toEqual({
      webhookId: 'hook_1',
      page: 1,
      perPage: 20,
      status: 'FAILED',
      query: 'abc',
      events: undefined,
    });
  });

  it('refuses an id that is not one it made', () => {
    expect(parseWebhookCallsPageId('not json')).toBeNull();
    expect(parseWebhookCallsPageId(JSON.stringify(['hook_1', 1, 20, 'NOPE', null, null]))).toEqual(
      expect.objectContaining({
        status: undefined,
      }),
    );
    expect(parseWebhookCallsPageId(JSON.stringify(['', 1, 20, null, null, null]))).toBeNull();
  });
});
