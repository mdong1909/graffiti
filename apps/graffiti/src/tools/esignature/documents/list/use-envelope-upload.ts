import { DEFAULT_DOCUMENT_TIME_ZONE, TIME_ZONES } from "@graffiti/shared/constants/time-zones.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { useRouter } from "@void/react";
import { useState } from "react";

import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { formatDocumentEditPath } from "~/tools/esignature/paths";

import { uploadEnvelope } from "../envelope-files";
import { getUploadErrorMessage } from "../error-messages";

/** One upload for the page, so picked and dropped files share its progress and its error. */
export const useEnvelopeUpload = (type: EnvelopeType) => {
  const team = useCurrentTeam();
  const router = useRouter();

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const upload = async (files: Array<File>) => {
    setUploadError(null);
    setIsUploading(true);

    const timezone =
      TIME_ZONES.find((zone) => zone === Intl.DateTimeFormat().resolvedOptions().timeZone) ??
      DEFAULT_DOCUMENT_TIME_ZONE;

    try {
      const payload = {
        type,
        title: files[0].name,
        meta: {
          timezone,
        },
      } satisfies TCreateEnvelopePayload;

      const { id } = await uploadEnvelope({ teamId: team.id, payload, files });

      const aiQueryParam = team.preferences.aiFeaturesEnabled ? "?ai=true" : "";

      await router.visit(toHref(`${formatDocumentEditPath(id)}${aiQueryParam}`));
    } catch (error_) {
      logger.error(error_);

      const error = AppError.parseError(error_);

      setUploadError(getUploadErrorMessage(error.code).description);
    } finally {
      setIsUploading(false);
    }
  };

  const refuse = (reason: string) => setUploadError(`Upload failed: ${reason}`);

  return { isUploading, uploadError, upload, refuse };
};

export type EnvelopeUpload = ReturnType<typeof useEnvelopeUpload>;
