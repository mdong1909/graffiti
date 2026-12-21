import { useSession } from '@graffiti/lib/client-only/providers/session';
import { AppError } from '@graffiti/lib/errors/app-error';
import { useMutation } from '@tanstack/react-query';
import { auth } from 'void/client';

export type UsePasswordSetupRequestOptions = {
  onSuccess?: () => void;
  onError?: (errorCode: string) => void;
};

/**
 * Sends the signed in user the standard password reset email so they can set a
 * password via a verified link, rather than letting a bare session mint one.
 */
export const usePasswordSetupRequest = ({ onSuccess, onError }: UsePasswordSetupRequestOptions = {}) => {
  const { user } = useSession();

  const { mutate, isPending, isSuccess, error } = useMutation({
    mutationFn: async () => {
      const { error: requestError } = await auth.requestPasswordReset({
        email: user.email,
        redirectTo: '/reset-password',
      });

      if (requestError) {
        throw new AppError(requestError.code ?? 'UNKNOWN_ERROR', {
          message: requestError.message,
        });
      }
    },
    onSuccess,
    onError: (err) => onError?.(AppError.parseError(err).code),
  });

  return {
    requestSetupLink: () => mutate(),
    isPending,
    isSuccess,
    errorCode: error ? AppError.parseError(error).code : null,
  };
};
