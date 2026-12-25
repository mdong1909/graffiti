import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FileDropZone } from "@graffiti/ui/FileDropZone";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { Container, Stack, Text, Title } from "@mantine/core";
import { FileTextIcon, LinkBreakIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { z } from "zod";

import { createRunInOrder } from "./run-in-order";

import classes from "./tenders.module.css";

type BidPageProps = {
  token: string;
  teamName: string;
  vendorName: string;
  tender: {
    title: string;
    description: string;
    closesAt: string;
    isClosed: boolean;
  };
  bid: {
    fileName: string;
    submittedAt: string;
  } | null;
  onSent: () => Promise<void>;
};

/** What a vendor's link opens: the tender, and the bid they sent, to replace until it closes. */
export const BidPage = ({ token, teamName, vendorName, tender, bid, onSent }: BidPageProps) => {
  const bidPath = `/api/bid/${encodeURIComponent(token)}`;
  const [problem, setProblem] = useState<string | null>(null);
  const [runInOrder] = useState(createRunInOrder);

  const uploads = useFileUploads({
    send: async (file, { signal, progress }) => {
      await sendFile(bidPath, {
        file,
        signal,
        progress,
        answer: z.object({ ok: z.literal(true) }),
      });
    },
  });

  const sendBid = async (file: File) => {
    setProblem(null);

    const [upload] = await uploads.add([file]);

    uploads.clear();
    setProblem(upload.error);
    // After a refusal too, since the tender may have just closed.
    await onSent();
  };

  // One at a time, in the order they were picked, so the last one picked is the one that's kept.
  const onFiles = ([file]: Array<File>) => {
    void runInOrder(async () => await sendBid(file));
  };

  return (
    <Container size="sm" w="100%" py="xl">
      <Stack gap="lg">
        <div>
          <Text size="sm" c="dimmed">
            {teamName} invited {vendorName} to bid
          </Text>
          <Title order={1}>{tender.title}</Title>
          <Text size="sm">
            {tender.isClosed ? "Closed" : "Closes"} {tender.closesAt}
          </Text>
        </div>

        <Sections>
          {tender.description !== "" && (
            <Section title="The work">
              <Text size="sm" className={classes.description}>
                {tender.description}
              </Text>
            </Section>
          )}

          <Section title="Your bid">
            <Stack gap="sm">
              {bid ? (
                <RowList bordered>
                  <ListRow
                    href={`${bidPath}/file`}
                    mark={<Mark icon={FileTextIcon} color="teal" size="sm" />}
                    title={bid.fileName}
                    summary={`Sent ${bid.submittedAt}`}
                  />
                </RowList>
              ) : (
                <EmptyNote icon={FileTextIcon} bordered>
                  {tender.isClosed ? "You didn’t send a bid" : "You haven’t sent a bid yet"}
                </EmptyNote>
              )}

              {tender.isClosed ? (
                <Notice tone="neutral" icon={LockSimpleIcon}>
                  This tender has closed. Bids can’t be sent or changed, and {teamName} can now open
                  them.
                </Notice>
              ) : (
                <>
                  <FileDropZone
                    accept="application/pdf"
                    multiple={false}
                    uploads={uploads}
                    problem={problem ?? undefined}
                    refusedLabel="Only PDFs can be sent."
                    overLabel={() => (bid ? "Drop to replace your bid" : "Drop to send your bid")}
                    onFiles={onFiles}
                  >
                    {bid ? "Choose a PDF to replace your bid" : "Choose a PDF to send as your bid"}
                  </FileDropZone>
                  <Text size="xs" c="dimmed">
                    {teamName} can’t open your bid before the tender closes. You can replace it
                    until then, and only the last PDF you send is kept.
                  </Text>
                </>
              )}
            </Stack>
          </Section>
        </Sections>
      </Stack>
    </Container>
  );
};

export const BidLinkEnded = () => (
  <StatusPage icon={LinkBreakIcon} title="This link no longer works">
    Use the link in the latest email you were sent, or ask whoever invited you for a new one.
  </StatusPage>
);
