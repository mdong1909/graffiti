/**
 * Polyfill for Promise.withResolvers (ES2024)
 * @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/withResolvers
 */

type PromiseWithResolvers<T> = {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
};

// The app's TypeScript lib predates ES2024, so the method is declared here.
const PromiseConstructorWithResolvers: PromiseConstructor & {
  withResolvers?: <T>() => PromiseWithResolvers<T>;
} = Promise;

if (typeof PromiseConstructorWithResolvers.withResolvers !== 'function') {
  PromiseConstructorWithResolvers.withResolvers = <T>(): PromiseWithResolvers<T> => {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;

    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });

    return { promise, resolve, reject };
  };
}

export {};
