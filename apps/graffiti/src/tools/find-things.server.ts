import type { Thing } from "./define-thing";
import { findEquipmentThings } from "./equipment/find-equipment.server";
import { findContractThings } from "./esignature/documents/find-contract-things.server";
import type { ReportingTool } from "./events";
import { findFileThings } from "./files/find-file-things.server";
import { findIssueThings } from "./issues/find-issue-links.server";
import { findMapThings } from "./map/find-map.server";
import { findTenderThings } from "./tenders/find-tenders.server";
import { findVendorThings } from "./vendors/find-vendors.server";

/**
 * Where the team's things open and how they stand now, by tool and id. One that can't be opened any more is left out. A
 * tool that isn't asked about anything makes no query.
 */
export const findThings = async (
  estateId: number,
  getIds: (tool: ReportingTool) => ReadonlyArray<string>,
): Promise<Record<ReportingTool, ReadonlyMap<string, Thing>>> => {
  const [equipment, esignature, files, issues, map, tenders, vendors] = await Promise.all([
    findEquipmentThings(estateId, getIds("equipment")),
    findContractThings(estateId, getIds("esignature")),
    findFileThings(estateId, getIds("files")),
    findIssueThings(estateId, getIds("issues")),
    findMapThings(estateId, getIds("map")),
    findTenderThings(estateId, getIds("tenders")),
    findVendorThings(estateId, getIds("vendors")),
  ]);

  return { equipment, esignature, files, issues, map, tenders, vendors };
};
