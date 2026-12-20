import type { APIResponse } from '@playwright/test';

// Tests name the response shape they expect and then assert on it, so the type documents the
// contract rather than proving it.
export const readJson = async <T>(response: Pick<APIResponse, 'json'>): Promise<T> => {
  return response.json();
};

export const parseJsonText = <T>(text: string): T => {
  return JSON.parse(text);
};
