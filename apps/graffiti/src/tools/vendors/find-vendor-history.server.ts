import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { ISSUE_STATUS_NAMES, ISSUE_STATUS_TONES } from "@graffiti/shared/issues/issueStatus.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import type { VendorHistoryEntry } from "@graffiti/shared/vendors/vendor.ts";

import type { ActiveMembership } from "../../server/team/get-active-team";
import { findVendorEquipment } from "../equipment/find-vendor-equipment.server";
import { formatEquipmentPath } from "../equipment/paths";
import { getDay, getShownStatus, isBeingSigned } from "../files/file-status";
import { findBriefFiles } from "../files/find-files.server";
import type { BriefFile } from "../files/find-files.server";
import { formatFilePath } from "../files/paths";
import { findVendorIssues } from "../issues/find-vendor-issues.server";
import { findVendorProjects } from "../issues/find-vendor-projects.server";
import { formatIssuePath, formatProjectPath } from "../issues/paths";
import { findVendorTenders } from "../tenders/find-vendor-tenders.server";
import { formatTenderPath } from "../tenders/paths";
import { getVendorBadge } from "../tenders/tender-status";

type FindHistoryOptions = {
  estateId: number;
  viewer: {
    id: number;
    access: ActiveMembership;
  };
  /** The estate's. */
  timeZone: string;
};

/** What each of the team's vendors was part of, the latest first, by the vendor's id. */
export const findVendorHistory = async ({ estateId, viewer, timeZone }: FindHistoryOptions) => {
  const { id, access } = viewer;
  const [files, tenders, issues, projects, equipment] = await Promise.all([
    hasPermission(access, "files.view")
      ? findBriefFiles({ member: access, viewer: { id, canManage: false }, now: new Date() })
      : [],
    hasPermission(access, "tenders.view") ? findVendorTenders(estateId) : [],
    hasPermission(access, "issues.view") ? findVendorIssues(estateId) : [],
    hasPermission(access, "issues.view") ? findVendorProjects(estateId) : [],
    hasPermission(access, "equipment.view") ? findVendorEquipment(estateId) : [],
  ]);

  const entries = [
    ...files
      .filter(({ deletedOn }) => deletedOn === null)
      .flatMap((file) =>
        [...new Set([file.vendorId, file.brokerId])].map((vendorId) => ({
          vendorId,
          entry: describeFile(file),
        })),
      ),
    ...tenders.map(({ vendorId, isClosed, ...tender }) => ({
      vendorId,
      entry: makeEntry({
        id: tender.id,
        kind: "tender",
        title: tender.title,
        day: getDay(tender.createdAt, timeZone),
        href: formatTenderPath(tender.id),
        status: getVendorBadge(tender, isClosed),
        isOpen: !isClosed,
      }),
    })),
    ...issues.map(({ vendorId, status, ...issue }) => ({
      vendorId,
      entry: makeEntry({
        id: issue.id,
        kind: "issue",
        title: `#${issue.number} ${issue.title}`,
        day: getDay(issue.createdAt, timeZone),
        href: formatIssuePath(issue.number),
        status: { label: ISSUE_STATUS_NAMES[status], tone: ISSUE_STATUS_TONES[status] },
        isOpen: status !== IssueStatus.DONE,
      }),
    })),
    ...projects.map(({ vendorId, id: projectId, name, addedAt, endedAt, closedAt }) => ({
      vendorId,
      entry: makeEntry({
        id: projectId,
        kind: "project",
        title: name,
        day: getDay(addedAt, timeZone),
        href: formatProjectPath(projectId),
        status:
          closedAt || endedAt
            ? { label: closedAt ? "Closed" : "Taken off", tone: "neutral" }
            : null,
        isOpen: closedAt === null && endedAt === null,
      }),
    })),
    ...equipment.map(({ vendorId, retiredAt, ...tile }) => ({
      vendorId,
      entry: makeEntry({
        id: tile.id,
        kind: "equipment",
        title: tile.name,
        day: getDay(tile.createdAt, timeZone),
        href: formatEquipmentPath(tile.id),
        status: retiredAt && { label: "Retired", tone: "neutral" },
        isOpen: false,
      }),
    })),
  ];

  const history = new Map<string, Array<VendorHistoryEntry>>();

  for (const { vendorId, entry } of entries.sort((one, other) =>
    other.entry.day.localeCompare(one.entry.day),
  )) {
    if (vendorId !== null) {
      history.set(vendorId, [...(history.get(vendorId) ?? []), entry]);
    }
  }

  return history;
};

/** A file someone asked for signatures on is a contract, and so is one that is signed. */
const describeFile = (file: BriefFile): VendorHistoryEntry => {
  const status = getShownStatus(file);

  return {
    id: file.id,
    kind: status ? "contract" : "document",
    title: file.name,
    day: file.signedOn ?? file.addedOn,
    href: formatFilePath(file.id),
    status:
      status ??
      (file.lockedUntil === null
        ? null
        : { label: `Opens ${formatDay(file.addedOn)}`, tone: "neutral" }),
    isOpen: isBeingSigned(file),
  };
};

const makeEntry = (entry: VendorHistoryEntry) => entry;
