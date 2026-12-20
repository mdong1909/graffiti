import type { APIResponse } from '@playwright/test';

// Tests name the response shape they expect and then assert on it, so the type documents the
// contract rather than proving it. This is the one place test code turns JSON into a typed value.
export const readJson = async <T>(response: Pick<APIResponse, 'json'>): Promise<T> => {
  // oxlint-disable-next-line typescript/no-unsafe-return
  return response.json();
};

export const parseJsonText = <T>(text: string): T => {
  // oxlint-disable-next-line typescript/no-unsafe-return
  return JSON.parse(text);
};
