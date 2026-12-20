/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * https://github.com/kiliman/remix-superjson/
 */
import { useLoaderData } from 'react-router';
import * as _superjson from 'superjson';
import type { SuperJSONResult } from 'superjson';

export type SuperJsonFunction = <Data>(data: Data, init?: number | ResponseInit) => SuperTypedResponse<Data>;

export declare type SuperTypedResponse<T = unknown> = Response & {
  superjson(): Promise<T>;
};

type AppData = any;
type DataFunction = (...args: Array<any>) => AppData; // matches any function
type DataOrFunction = AppData | DataFunction;

export type UseDataFunctionReturn<T extends DataOrFunction> = T extends (...args: Array<any>) => infer Output
  ? Awaited<Output> extends SuperTypedResponse<infer U>
    ? U
    : Awaited<ReturnType<T>>
  : Awaited<T>;

export const superLoaderJson: SuperJsonFunction = (data, init = {}) => {
  const responseInit = typeof init === 'number' ? { status: init } : init;
  const headers = new Headers(responseInit.headers);

  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8');
  }

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The branded type only carries T so useSuperLoaderData can infer it.
  return new Response(_superjson.stringify(data), {
    ...responseInit,
    headers,
  }) as SuperTypedResponse<typeof data>;
};

export function useSuperLoaderData<T = AppData>(): UseDataFunctionReturn<T> {
  const data = useLoaderData<SuperJSONResult>();

  return _superjson.deserialize(data);
}
