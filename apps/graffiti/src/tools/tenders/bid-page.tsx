import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import { findUenProblem } from "@graffiti/shared/vendors/uen.ts";
import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FileDropZone } from "@graffiti/ui/FileDropZone";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { Button, Container, Stack, Text, Title } from "@mantine/core";
import { FileTextIcon, LinkBreakIcon, LockSimpleIcon, ProhibitIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { z } from "zod";

import { Fingerprint } from "./fingerprint";
import { createRunInOrder } from "./run-in-order";
import { UenField } from "./uen-field";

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
    /** Null for a bid sent before receipts were. */
    sha256: string | null;
    /** Its registered name and UEN. */
    company: string | null;
    submittedAt: string;
  } | null;
  /** From this bid, or the last one they sent the estate. */
  uen: string | null;
  /** They said they won't bid. */
  hasDeclined: boolean;
  /** Opened from Decline in the email. */
  asksToDecline: boolean;
  /** They sent a bid or declined, so the page is out of date. */
  onChanged: () => Promise<void>;
};

/** What a vendor's link opens: the tender, and the bid they sent, to replace until it closes. */
export const BidPage = ({
  token,
  teamName,
  vendorName,
  tender,
  bid,
  uen: savedUen,
  hasDeclined,
  asksToDecline,
  onChanged,
}: BidPageProps) => {
  const bidPath = `/api/bid/${encodeURIComponent(token)}`;
  const [problem, setProblem] = useState<string | null>(null);
  const [uen, setUen] = useState(savedUen ?? "");
  const [uenProblem, setUenProblem] = useState<string | null>(null);
  const uenInput = useRef<HTMLInputElement>(null);
  const [isReceiptMissing, setIsReceiptMissing] = useState(false);
  const [runInOrder] = useState(createRunInOrder);
  const canDecline = !tender.isClosed && !bid && !hasDeclined;
  const [isDeclining, setIsDeclining] = useState(asksToDecline && canDecline);

  const uploads = useFileUploads({
    send: async (file, { signal, progress }) => {
      const { isReceiptSent } = await sendFile(bidPath, {
        file,
        fields: { uen },
        signal,
        progress,
        answer: ZSentSchema,
      });

      setIsReceiptMissing(!isReceiptSent);
    },
  });

  const sendBid = async (file: File) => {
    setProblem(null);

    const [upload] = await uploads.add([file]);

    uploads.clear();
    setProblem(upload.error);
    // After a refusal too, since the tender may have just closed.
    await onChanged();
  };

  // One at a time, in the order they were picked, so the last one picked is the one that's kept.
  const onFiles = ([file]: Array<File>) => {
    const wrong = findUenProblem(uen);

    if (wrong) {
      setUenProblem(wrong);
      uenInput.current?.focus();

      return;
    }

    void runInOrder(async () => await sendBid(file));
  };

  const decline = async () => {
    try {
      const response = await fetch(`${bidPath}/decline`, { method: "POST" });

      if (!response.ok) {
        return ZRefusalSchema.parse(await response.json()).error;
      }
    } catch {
      return "Couldn’t decline. Try again.";
    }

    await onChanged();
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
                    extra={bid.company}
                    detail={bid.sha256 && <Fingerprint sha256={bid.sha256} />}
                  />
                </RowList>
              ) : (
                tender.isClosed && (
                  <EmptyNote icon={FileTextIcon} bordered>
                    {hasDeclined ? "You declined to bid" : "You didn’t send a bid"}
                  </EmptyNote>
                )
              )}

              {isReceiptMissing && (
                <Notice tone="warning">
                  Your bid is in, but its receipt couldn’t be emailed. Keep the fingerprint above
                  with your PDF.
                </Notice>
              )}

              {tender.isClosed ? (
                <Notice tone="neutral" icon={LockSimpleIcon}>
                  This tender has closed. Bids can’t be sent or changed, and {teamName} can now open
                  them.
                </Notice>
              ) : (
                <>
                  <UenField
                    ref={uenInput}
                    lookupPath={`${bidPath}/company`}
                    value={uen}
                    problem={uenProblem}
                    onChange={(value) => {
                      setUen(value);
                      setUenProblem(null);
                    }}
                  />
                  <FileDropZone
                    accept="application/pdf"
                    multiple={false}
                    uploads={uploads}
                    problem={problem ?? undefined}
                    refusedLabel="Only PDFs can be sent."
                    overLabel={() => (bid ? "Drop to replace your bid" : "Drop to send your bid")}
                    action={bid ? "Replace PDF" : "Upload PDF"}
                    onFiles={onFiles}
                  >
                    {getUploadText({ hasDeclined, hasBid: bid !== null })}
                  </FileDropZone>
                  <Text size="xs" c="dimmed">
                    Your bid is encrypted. Nobody at {teamName}, managers included, can open it in
                    Graffiti before the deadline. They can see that you’ve bid. You can replace it
                    until then, and only the last PDF you send is kept.
                  </Text>
                  {canDecline && (
                    <Button
                      variant="default"
                      leftSection={<ProhibitIcon size={16} />}
                      className={classes.decline}
                      onClick={() => setIsDeclining(true)}
                    >
                      Decline to bid
                    </Button>
                  )}
                </>
              )}
            </Stack>
          </Section>
        </Sections>
      </Stack>

      <ConfirmModal
        opened={isDeclining}
        onClose={() => setIsDeclining(false)}
        icon={ProhibitIcon}
        title="Decline to bid?"
        action="Decline"
        loadingLabel="Declining…"
        onConfirm={decline}
      >
        {teamName} will see that you declined. You can still send a bid until the tender closes.
      </ConfirmModal>
    </Container>
  );
};

const ZSentSchema = z.object({
  isReceiptSent: z.boolean(),
});

const ZRefusalSchema = z.object({
  error: z.string(),
});

const getUploadText = ({ hasDeclined, hasBid }: { hasDeclined: boolean; hasBid: boolean }) => {
  if (hasBid) {
    return "Send another PDF to replace your bid";
  }

  return hasDeclined
    ? "You declined to bid. You can still send one, as a PDF"
    : "You haven’t sent a bid yet. Send it as one PDF";
};

export const BidLinkEnded = () => (
  <StatusPage icon={LinkBreakIcon} title="This link no longer works">
    Use the link in the latest email you were sent, or ask whoever invited you for a new one.
  </StatusPage>
);
