import { describe, expect, it } from 'vite-plus/test';

import { toEmailAddress } from './email-address';

describe('toEmailAddress', () => {
  it('keeps a display name that is a real name', () => {
    expect(toEmailAddress({ name: 'Ada Lovelace', address: 'ada@example.com' })).toEqual({
      email: 'ada@example.com',
      name: 'Ada Lovelace',
    });
  });

  it('drops a display name holding an @, which the Void sender rejects', () => {
    expect(toEmailAddress({ name: 'ada@example.com', address: 'ada@example.com' })).toEqual({
      email: 'ada@example.com',
    });
  });

  it('turns a bare address string into an address with no name', () => {
    expect(toEmailAddress('ada@example.com')).toEqual({ email: 'ada@example.com' });
  });
});
