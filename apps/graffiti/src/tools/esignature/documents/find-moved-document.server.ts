import { hasPermission } from "@graffiti/shared/constants/permissions.ts";

import { getActiveMembership } from "../../../server/team/get-active-team";
import { formatFileEditPath, formatFilePath } from "../../files/paths";
import { parseDocumentPath } from "../paths";
import { findContractById, findLastContract } from "./find-team-contract.server";

/**
 * Where a contract's old address leads: its file, or the file's editor. Emails already sent and bookmarks still use
 * them. Null for any other address, and for a contract the person may not see.
 */
export const findMovedDocument = async (userId: number, { pathname, searchParams }: URL) => {
  const old = parseDocumentPath(pathname);
  const membership = old && (await getActiveMembership(userId));

  if (!membership) {
    return old && "/";
  }

  const { estateId } = membership;

  if (!hasPermission(membership, "esignature.view")) {
    return "/";
  }

  const contract = await findContractById(estateId, old.envelopeId);

  if (!contract) {
    return null;
  }

  // The file's editor opens its last request, so an earlier one is only on the file.
  const opensEditor =
    old.isEditor &&
    (await findLastContract(estateId, contract.fileId))?.envelopeId === contract.envelopeId;

  if (!opensEditor) {
    return formatFilePath(contract.fileId);
  }

  const step = searchParams.get("step");
  const editPath = formatFileEditPath(contract.fileId);

  return step === null ? editPath : `${editPath}?${new URLSearchParams({ step })}`;
};
