import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { IssueLinkChoices, IssueLinkDialog } from "@graffiti/ui/issues/IssueLinkDialog";
import type { LinkChoice } from "@graffiti/ui/issues/IssueLinkDialog";
import { SkeletonLines } from "@graffiti/ui/loading/Skeletons";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Suspense } from "react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { useFilesPage } from "../files/use-files-page";
import type { FileRow } from "../files/views";
import { TenderListView, tendersRequest, TendersPageView, TenderView } from "../tenders/views";
import { useIssueActivity } from "./use-issue-activity";

type IssueLinkPickerProps = {
  issueId: string;
  /** The vendors whose people will see what is added. */
  sharedWith: ReadonlyArray<string>;
  onPick: (choice: LinkChoice) => void;
  onClose: () => void;
};

/** Every tender and file of the estate that isn't on the issue yet. */
export const IssueLinkPicker = ({ issueId, sharedWith, onPick, onClose }: IssueLinkPickerProps) => (
  <IssueLinkDialog sharedWith={sharedWith} onClose={onClose}>
    <Suspense fallback={<SkeletonLines lines={4} />}>
      <Choices issueId={issueId} onPick={onPick} />
    </Suspense>
  </IssueLinkDialog>
);

const Choices = ({ issueId, onPick }: Pick<IssueLinkPickerProps, "issueId" | "onPick">) => {
  const { timeZone } = useTimeClock();
  const activity = useIssueActivity(issueId);
  const tenders = useTenders();
  const { files } = useFilesPage("stale-while-revalidate");
  const linkedIds = new Set([...(activity?.tenders ?? []), ...(activity?.files ?? [])].map(getId));

  const choices = [
    ...tenders.map(({ id, title, isClosed, closesAt }) => ({
      id,
      kind: "tender" as const,
      name: title,
      about: `${isClosed ? "Closed" : "Closes"} ${formatDate(new Date(closesAt), { dateStyle: "medium", timeZone })}`,
    })),
    ...files
      .filter(({ deletedOn }) => deletedOn === null)
      .map((file) => ({
        id: file.id,
        kind: isContract(file) ? ("contract" as const) : ("file" as const),
        name: file.name,
        about: describeFile(file),
      })),
  ];

  return (
    <IssueLinkChoices choices={choices.filter(({ id }) => !linkedIds.has(id))} onPick={onPick} />
  );
};

const getId = ({ id }: { id: string }) => id;

const useTenders = () => {
  const { tenders } = usePageRequest(tendersRequest(), { mode: "stale-while-revalidate" });
  const page = useView(TendersPageView, tenders);
  const [items = []] = useListView(TenderListView, page?.tenders);

  return useViews(
    TenderView,
    items.map(({ node }) => node),
  );
};

const isContract = ({ signedOn, envelopeStatus }: FileRow) =>
  signedOn !== null || (envelopeStatus !== null && envelopeStatus !== "DRAFT");

const describeFile = ({ signedOn, envelopeStatus, addedOn }: FileRow) => {
  if (signedOn !== null) {
    return `Signed ${formatDay(signedOn)}`;
  }

  return envelopeStatus === "PENDING" ? "Out for signing" : `Added ${formatDay(addedOn)}`;
};
