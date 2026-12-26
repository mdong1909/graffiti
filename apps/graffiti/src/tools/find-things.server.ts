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
  teamId: number,
  getIds: (tool: ReportingTool) => ReadonlyArray<string>,
): Promise<Record<ReportingTool, ReadonlyMap<string, Thing>>> => {
  const [equipment, esignature, files, issues, map, tenders, vendors] = await Promise.all([
    findEquipmentThings(teamId, getIds("equipment")),
    findContractThings(teamId, getIds("esignature")),
    findFileThings(teamId, getIds("files")),
    findIssueThings(teamId, getIds("issues")),
    findMapThings(teamId, getIds("map")),
    findTenderThings(teamId, getIds("tenders")),
    findVendorThings(teamId, getIds("vendors")),
  ]);

  return { equipment, esignature, files, issues, map, tenders, vendors };
};
