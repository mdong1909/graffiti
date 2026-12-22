import { useSession } from "@graffiti/lib/client-only/providers/session";
import { AppError } from "@graffiti/lib/errors/app-error";
import { useState } from "react";
import { auth } from "void/client";

export type UsePasswordSetupRequestOptions = {
  onSuccess?: () => void;
  onError?: (errorCode: string) => void;
};

/**
 * Sends the signed in user the standard password reset email so they can set a
 * password via a verified link, rather than letting a bare session mint one.
 */
export const usePasswordSetupRequest = ({
  onSuccess,
  onError,
}: UsePasswordSetupRequestOptions = {}) => {
  const { user } = useSession();

  const [isPending, setIsPending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const requestSetupLink = async () => {
    setIsPending(true);
    setIsSuccess(false);
    setErrorCode(null);

    try {
      const { error: requestError } = await auth.requestPasswordReset({
        email: user.email,
        redirectTo: "/reset-password",
      });

      if (requestError) {
        throw new AppError(requestError.code ?? "UNKNOWN_ERROR", {
          message: requestError.message,
        });
      }

      setIsSuccess(true);
      onSuccess?.();
    } catch (error) {
      const code = AppError.parseError(error).code;

      setErrorCode(code);
      onError?.(code);
    }

    setIsPending(false);
  };

  return {
    requestSetupLink: () => void requestSetupLink(),
    isPending,
    isSuccess,
    errorCode,
  };
};
