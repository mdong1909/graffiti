import { readFeedbackContext } from "@graffiti/shared/feedback/feedback.ts";
import type { FeedbackContext } from "@graffiti/shared/feedback/feedback.ts";
import { FEEDBACK_KIND_LABELS } from "@graffiti/shared/feedback/labels.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import {
  FEEDBACK_KIND_ICONS,
  FeedbackDeviceFacts,
  FeedbackPageTrail,
} from "@graffiti/shell/feedback/client/index.ts";
import { EntityPage } from "@graffiti/shell/layouts/EntityPage.tsx";
import { Mark } from "@graffiti/ui/Mark";
import { Markdown } from "@graffiti/ui/markdown/Markdown";
import { PageFact } from "@graffiti/ui/PageFact";
import { Section } from "@graffiti/ui/Section";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Stack, Text } from "@mantine/core";
import {
  CalendarBlankIcon,
  CrosshairIcon,
  FileIcon,
  FileTextIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { GenericErrorLayout } from "~/client/layouts/generic-error-layout";
import { toHref } from "~/client/url/href";

import {
  AdminFeedbackFileListView,
  AdminFeedbackFileView,
  adminFeedbackRequest,
  AdminFeedbackView,
} from "./views";

import classes from "./admin-feedback.module.css";

type AdminFeedbackDetailsProps = {
  feedbackId: string;
  mode: FatePageMode;
};

/** One feedback with everything sent with it. */
export const AdminFeedbackDetails = ({ feedbackId, mode }: AdminFeedbackDetailsProps) => {
  const { adminFeedback: feedbackRef } = usePageRequest(adminFeedbackRequest(feedbackId), { mode });

  const feedback = useView(AdminFeedbackView, feedbackRef);
  const [fileItems = []] = useListView(AdminFeedbackFileListView, feedback?.files);
  const files = useViews(
    AdminFeedbackFileView,
    fileItems.map(({ node }) => node),
  );

  if (!feedback) {
    return <GenericErrorLayout errorCode={404} />;
  }

  const { label, color } = FEEDBACK_KIND_LABELS[feedback.kind];
  const { pageTitle, pagePath, sectionTitle } = feedback;

  return (
    <div className={classes.page}>
      <EntityPage
        mark={<Mark size="lg" color={color} icon={FEEDBACK_KIND_ICONS[feedback.kind]} />}
        title={label}
        handle={feedback.id}
        facts={[
          [
            {
              label: "From",
              value: (
                <PageFact icon={UserIcon}>
                  <Anchor
                    component={Link}
                    href={`/admin/users/${feedback.senderId}`}
                    c="inherit"
                    inherit
                  >
                    {feedback.senderName || feedback.senderEmail}
                  </Anchor>
                </PageFact>
              ),
            },
            {
              label: "Sent",
              value: <PageFact icon={CalendarBlankIcon}>{formatDate(feedback.createdAt)}</PageFact>,
            },
          ],
          [
            pagePath !== null && {
              label: "Page",
              value: (
                <PageFact icon={FileTextIcon} title={pagePath}>
                  {isAppPath(pagePath) ? (
                    <Anchor component={Link} href={toHref(pagePath)} c="inherit" inherit>
                      {pageTitle}
                    </Anchor>
                  ) : (
                    pageTitle
                  )}
                </PageFact>
              ),
            },
            sectionTitle !== null && {
              label: "About",
              value: <PageFact icon={CrosshairIcon}>{sectionTitle}</PageFact>,
            },
          ],
        ]}
      >
        <Section title="Message">
          <Markdown compact anchors={false} remoteContent={false}>
            {feedback.message}
          </Markdown>
        </Section>

        {(files.length > 0 || feedback.filesDeletedAt !== null) && (
          <Section title="Files">
            <Stack gap="md" align="flex-start">
              {files.map((file) => (
                <SentFile key={file.id} feedbackId={feedback.id} file={file} />
              ))}

              {feedback.filesDeletedAt !== null && (
                <Text size="sm" c="dimmed">
                  Files are deleted 90 days after they’re sent.
                </Text>
              )}
            </Stack>
          </Section>
        )}

        <SentWith context={parseContext(feedback.context)} />
      </EntityPage>
    </div>
  );
};

type SentFileProps = {
  feedbackId: string;
  file: {
    id: number;
    name: string;
    type: string;
    size: number;
  };
};

const SentFile = ({ feedbackId, file }: SentFileProps) => {
  const numbers = numberFormats(useTimeClock().region);
  const url = `/api/feedback/${feedbackId}/${file.id}`;

  return (
    <div>
      {file.type.startsWith("image/") && (
        <a href={url} target="_blank" rel="noreferrer">
          <img className={classes.image} src={url} alt={file.name} loading="lazy" />
        </a>
      )}

      <PageFact icon={FileIcon}>
        <Anchor href={url} target="_blank" rel="noreferrer" c="inherit" inherit>
          {file.name}
        </Anchor>{" "}
        {numbers.fileSize(file.size)}
      </PageFact>
    </div>
  );
};

const SentWith = ({ context }: { context: FeedbackContext }) => {
  const { device, trail = [], failures = [], consoleErrors = [], build } = context;

  const errors = [
    ...failures.map(({ where, message, reference }) =>
      [where, message, reference && `(${reference})`].filter(Boolean).join(" "),
    ),
    ...consoleErrors,
  ];

  return (
    <>
      {device && (
        <Section title="Device">
          <FeedbackDeviceFacts device={device} />
        </Section>
      )}

      {trail.length > 0 && (
        <Section title="Pages before">
          <Text size="sm" component="div">
            <FeedbackPageTrail trail={trail} />
          </Text>
        </Section>
      )}

      {errors.length > 0 && (
        <Section title="Errors">
          <Stack gap="xs">
            {errors.map((error, index) => (
              <div key={index} className={classes.error}>
                {error}
              </div>
            ))}
          </Stack>
        </Section>
      )}

      {build && (
        <Section title="Build">
          <Text size="sm">{build.commit}</Text>
        </Section>
      )}
    </>
  );
};

// The path is whatever the sender's request said, so only one inside this app becomes a link.
const isAppPath = (path: string) => /^\/(?![/\\])/.test(path);

const parseContext = (json: string) => {
  const value: unknown = JSON.parse(json);

  return readFeedbackContext(value);
};
