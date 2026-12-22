import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Envelope, Recipient } from "@graffiti/shared/records/rows.ts";
import type {
  TDocumentAuthOptions,
  TRecipientAccessAuthTypes,
  TRecipientActionAuthTypes,
  TRecipientAuthOptions,
} from "@graffiti/shared/types/document-auth.ts";
import { DocumentAuth } from "@graffiti/shared/types/document-auth.ts";
import type { SessionUser } from "@graffiti/shared/types/session-user.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { createContext, useContext, useMemo, useState } from "react";

import { useAuthClientData } from "~/client/use-auth-client-data";
import { listUserPasskeys } from "~/utils/passkeys";
import type { PasskeySummary } from "~/utils/passkeys";

import type { DocumentSigningAuthDialogProps } from "./document-signing-auth-dialog";
import { DocumentSigningAuthDialog } from "./document-signing-auth-dialog";

type PasskeyData = {
  passkeys: Array<PasskeySummary>;
  isInitialLoading: boolean;
  isRefetching: boolean;
  isError: boolean;
};

type SigningAuthRecipient = Pick<
  Recipient,
  "authOptions" | "email" | "role" | "name" | "token" | "id"
>;

type DocumentSigningAuthContextValue = {
  executeActionAuthProcedure: (_value: ExecuteActionAuthProcedureOptions) => Promise<void>;
  documentAuthOptions: Envelope["authOptions"];
  documentAuthOption: TDocumentAuthOptions;
  setDocumentAuthOptions: (_value: Envelope["authOptions"]) => void;
  recipient: SigningAuthRecipient;
  recipientAuthOption: TRecipientAuthOptions;
  setRecipient: (_value: SigningAuthRecipient) => void;
  derivedRecipientAccessAuth: Array<TRecipientAccessAuthTypes>;
  derivedRecipientActionAuth: Array<TRecipientActionAuthTypes>;
  isAuthRedirectRequired: boolean;
  isCurrentlyAuthenticating: boolean;
  setIsCurrentlyAuthenticating: (_value: boolean) => void;
  passkeyData: PasskeyData;
  preferredPasskeyId: number | null;
  setPreferredPasskeyId: (_value: number | null) => void;
  user?: SessionUser | null;
  refetchPasskeys: () => Promise<void>;
};

const DocumentSigningAuthContext = createContext<DocumentSigningAuthContextValue | null>(null);

const useDocumentSigningAuthContext = () => {
  return useContext(DocumentSigningAuthContext);
};

export const useRequiredDocumentSigningAuthContext = () => {
  const context = useDocumentSigningAuthContext();

  if (!context) {
    throw new Error("Document signing auth context is required");
  }

  return context;
};

export interface DocumentSigningAuthProviderProps {
  documentAuthOptions: Envelope["authOptions"];
  recipient: SigningAuthRecipient;
  user?: SessionUser | null;
  children: React.ReactNode;
}

export const DocumentSigningAuthProvider = ({
  documentAuthOptions: initialDocumentAuthOptions,
  recipient: initialRecipient,
  user,
  children,
}: DocumentSigningAuthProviderProps) => {
  const [documentAuthOptions, setDocumentAuthOptions] = useState(initialDocumentAuthOptions);
  const [recipient, setRecipient] = useState(initialRecipient);

  const [isCurrentlyAuthenticating, setIsCurrentlyAuthenticating] = useState(false);
  const [preferredPasskeyId, setPreferredPasskeyId] = useState<number | null>(null);

  const {
    documentAuthOption,
    recipientAuthOption,
    derivedRecipientAccessAuth,
    derivedRecipientActionAuth,
  } = useMemo(
    () =>
      extractDocumentAuthMethods({
        documentAuth: documentAuthOptions,
        recipientAuth: recipient.authOptions,
      }),
    [documentAuthOptions, recipient],
  );

  const passkeyQuery = useAuthClientData(listUserPasskeys, {
    enabled: derivedRecipientActionAuth?.includes(DocumentAuth.PASSKEY) ?? false,
  });

  const passkeyData: PasskeyData = {
    passkeys: passkeyQuery.data ?? [],
    isInitialLoading: passkeyQuery.isLoading,
    isRefetching: passkeyQuery.isRefetching,
    isError: passkeyQuery.isError,
  };

  const [documentAuthDialogPayload, setDocumentAuthDialogPayload] =
    useState<ExecuteActionAuthProcedureOptions | null>(null);

  /**
   * The pre calculated auth payload if the current user is authenticated correctly
   * for the `derivedRecipientActionAuth`.
   *
   * Will be `null` if the user still requires authentication, or if they don't need
   * authentication.
   */
  const preCalculatedActionAuthOptions = useMemo(() => {
    if (
      !derivedRecipientActionAuth ||
      derivedRecipientActionAuth.length === 0 ||
      derivedRecipientActionAuth.includes(DocumentAuth.EXPLICIT_NONE)
    ) {
      return {
        type: DocumentAuth.EXPLICIT_NONE,
      };
    }

    if (
      derivedRecipientActionAuth.includes(DocumentAuth.ACCOUNT) &&
      user?.email === recipient.email
    ) {
      return {
        type: DocumentAuth.ACCOUNT,
      };
    }

    return null;
  }, [derivedRecipientActionAuth, user, recipient]);

  const executeActionAuthProcedure = async (options: ExecuteActionAuthProcedureOptions) => {
    // Directly run callback if no auth required.
    if (!derivedRecipientActionAuth || options.actionTarget !== FieldType.SIGNATURE) {
      await options.onReauthFormSubmit();
      return;
    }

    // Run callback with precalculated auth options if available.
    if (preCalculatedActionAuthOptions) {
      setDocumentAuthDialogPayload(null);
      await options.onReauthFormSubmit(preCalculatedActionAuthOptions);
      return;
    }

    // Request the required auth from the user.
    setDocumentAuthDialogPayload({
      ...options,
    });
  };

  const [previousPasskeys, setPreviousPasskeys] = useState<typeof passkeyQuery.data>(undefined);

  if (passkeyQuery.data !== previousPasskeys) {
    setPreviousPasskeys(passkeyQuery.data);

    if (!preferredPasskeyId && passkeyQuery.data && passkeyQuery.data.length > 0) {
      setPreferredPasskeyId(passkeyQuery.data[0].id);
    }
  }

  // Assume that a user must be logged in for any auth requirements.
  const isAuthRedirectRequired = Boolean(
    derivedRecipientActionAuth &&
    derivedRecipientActionAuth.length > 0 &&
    !derivedRecipientActionAuth.includes(DocumentAuth.EXPLICIT_NONE) &&
    user?.email !== recipient.email,
  );

  const refetchPasskeys = async () => {
    await passkeyQuery.refetch();
  };

  return (
    <DocumentSigningAuthContext.Provider
      value={{
        user,
        documentAuthOptions,
        setDocumentAuthOptions,
        executeActionAuthProcedure,
        recipient,
        setRecipient,
        documentAuthOption,
        recipientAuthOption,
        derivedRecipientAccessAuth,
        derivedRecipientActionAuth,
        isAuthRedirectRequired,
        isCurrentlyAuthenticating,
        setIsCurrentlyAuthenticating,
        passkeyData,
        preferredPasskeyId,
        setPreferredPasskeyId,
        refetchPasskeys,
      }}
    >
      {children}

      {documentAuthDialogPayload && derivedRecipientActionAuth && (
        <DocumentSigningAuthDialog
          open={true}
          onOpenChange={() => setDocumentAuthDialogPayload(null)}
          onReauthFormSubmit={documentAuthDialogPayload.onReauthFormSubmit}
          actionTarget={documentAuthDialogPayload.actionTarget}
          availableAuthTypes={derivedRecipientActionAuth}
        />
      )}
    </DocumentSigningAuthContext.Provider>
  );
};

type ExecuteActionAuthProcedureOptions = Omit<
  DocumentSigningAuthDialogProps,
  "open" | "onOpenChange" | "documentAuthType" | "recipientRole" | "availableAuthTypes"
>;

DocumentSigningAuthProvider.displayName = "DocumentSigningAuthProvider";
