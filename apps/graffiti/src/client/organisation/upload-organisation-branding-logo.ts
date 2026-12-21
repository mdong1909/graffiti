import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';

/**
 * Stores the organisation's branding logo, or clears it when `brandingLogo` is null.
 */
export const uploadOrganisationBrandingLogo = async (organisationId: string, brandingLogo: File | null) => {
  const formData = new FormData();

  if (brandingLogo) {
    formData.append('brandingLogo', brandingLogo);
  }

  const response = await fetch(`/api/branding/logo/organisation/${encodeURIComponent(organisationId)}`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw await toAppError(response);
  }
};

const toAppError = async (response: Response) => {
  const body: unknown = await response.json().catch(() => null);

  return AppError.parseFromJSON(body) ?? new AppError(AppErrorCode.UNKNOWN_ERROR, { statusCode: response.status });
};
