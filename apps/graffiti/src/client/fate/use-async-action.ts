import { useState } from 'react';

type AsyncActionOptions<Result> = {
  onSuccess?: (result: Result) => void | Promise<void>;
  onError?: (error: unknown) => void;
};

/**
 * An async call with the pending and success flags a button needs, in the shape of react-query's `useMutation`:
 * `mutateAsync` runs `onSuccess` or `onError`, then resolves or rethrows, and `isPending` lasts until `onSuccess`
 * has finished.
 */
export const useAsyncAction = <Args extends Array<unknown>, Result>(
  action: (...args: Args) => Promise<Result>,
  { onSuccess, onError }: AsyncActionOptions<Result> = {},
) => {
  const [status, setStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');

  const mutateAsync = async (...args: Args) => {
    setStatus('pending');

    try {
      const result = await action(...args);

      await onSuccess?.(result);
      setStatus('success');

      return result;
    } catch (error) {
      setStatus('error');
      onError?.(error);

      throw error;
    }
  };

  return {
    mutateAsync,
    isPending: status === 'pending',
    isSuccess: status === 'success',
  };
};
