import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { BID_PART_BYTES } from "@graffiti/shared/tenders/bid-limits.ts";
import { xhrTransport } from "@graffiti/shared/upload/fileTransport.ts";
import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import { findUenProblem, normalizeUen, isUen } from "@graffiti/shared/vendors/uen.ts";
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
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Button, Container, FileButton, Group, Stack, Text, Title } from "@mantine/core";
import { FileTextIcon, LinkBreakIcon, LockSimpleIcon, ProhibitIcon } from "@phosphor-icons/react";
import { useCallback, useRef, useState } from "react";
import { z } from "zod";

import { Fingerprint } from "./fingerprint";
import { prepareBid } from "./prepare-bid";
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
  const [selected, setSelected] = useState<{ file: File; names: Array<string> } | null>(null);
  const [uen, setUen] = useState(savedUen ?? "");
  const [uenProblem, setUenProblem] = useState<string | null>(null);
  const uenInput = useRef<HTMLInputElement>(null);
  const [isReceiptMissing, setIsReceiptMissing] = useState(false);

  const canDecline = !tender.isClosed && !bid && !hasDeclined;
  const [isDeclining, setIsDeclining] = useState(asksToDecline && canDecline);

  const uploads = useFileUploads({
    send: async (file, { signal, progress }) => {
      const { isReceiptSent } = await sendFile(bidPath, {
        file,
        ...(file.size > BID_PART_BYTES
          ? {
              body: "file" as const,
              name: "bid.pdf",
              transport: xhrTransport(undefined, {
                "X-Bid-Name": encodeURIComponent(file.name),
                "X-Bid-Uen": normalizeUen(uen),
              }),
            }
          : { fields: { uen } }),
        signal,
        progress,
        answer: ZSentSchema,
      });

      setIsReceiptMissing(!isReceiptSent);
    },
  });

  const sendBid = usePendingAction(async (file: File) => {
    const wrong = findUenProblem(uen);
    if (wrong) {
      setUenProblem(wrong);
      uenInput.current?.focus();
      return;
    }

    const [upload] = await uploads.add([file]);
    uploads.clear();
    if (!upload.error) {
      setSelected(null);
    }
    // After a refusal too, since the tender may have just closed.
    await onChanged();
    return upload.error;
  });

  const choose = usePendingAction(
    async (files: Array<File>) => {
      if (!files.length) {
        return;
      }
      sendBid.clearError();
      const file = await prepareBid(files);
      if (typeof file === "string") {
        return file;
      }
      setSelected({ file, names: files.map((entry) => entry.name) });
      const wrong = findUenProblem(uenInput.current?.value ?? uen);
      if (wrong) {
        setUenProblem(wrong);
        uenInput.current?.focus();
      }
    },
    { failure: "Couldn’t read this file. Choose it again." },
  );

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

              {bid && !tender.isClosed && !selected && !isReceiptMissing && (
                <Notice tone="positive">
                  Bid received and sealed. You can download your PDF above.
                </Notice>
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
                  {(!bid || selected) && (
                    <UenField
                      previous={savedUen}
                      isReplacement={!!bid}
                      disabled={sendBid.pending}
                      ref={uenInput}
                      lookupPath={`${bidPath}/company`}
                      value={uen}
                      problem={uenProblem}
                      onChange={(value) => {
                        setUen(value);
                        setUenProblem(null);
                      }}
                    />
                  )}
                  {selected ? (
                    <Stack gap="xs">
                      {selected.names.length > 1 && (
                        <Text className={classes.description} size="sm">
                          Combined in order · {selected.names.join(" → ")}
                        </Text>
                      )}
                      <SelectedPdf file={selected.file} />
                      {!sendBid.pending && (
                        <Text size="sm">
                          {bid
                            ? `This will replace ${bid.fileName}. Only the new PDF will be kept.`
                            : "Your PDF hasn’t been sent yet."}
                        </Text>
                      )}
                      {!sendBid.pending && isUen(uen) && (
                        <Text size="sm" fw={500}>
                          {bid && savedUen && savedUen !== normalizeUen(uen)
                            ? `Replacing this bid also changes the UEN from ${savedUen} to ${normalizeUen(uen)}.`
                            : `You’re about to submit this PDF with UEN ${normalizeUen(uen)}.`}
                        </Text>
                      )}
                      {sendBid.error && <Notice tone="danger">{sendBid.error}</Notice>}
                      <Group justify="space-between">
                        <Button
                          variant="default"
                          disabled={sendBid.pending}
                          onClick={() => {
                            setSelected(null);
                            if (bid) {
                              setUen(savedUen ?? "");
                              setUenProblem(null);
                            }
                          }}
                        >
                          Remove PDF
                        </Button>
                        <Button
                          loading={sendBid.pending}
                          onClick={() => sendBid.run(selected.file)}
                        >
                          {bid ? "Replace bid" : "Send bid"}
                        </Button>
                      </Group>
                      {sendBid.pending && (
                        <Text role="status" size="sm">
                          {uploads.summary.percent === null
                            ? "Saving bid…"
                            : `Sending PDF · ${uploads.summary.percent}%`}
                        </Text>
                      )}
                    </Stack>
                  ) : choose.pending ? (
                    <Text role="status" size="sm">
                      Preparing your PDF…
                    </Text>
                  ) : bid ? (
                    <>
                      {choose.error && <Notice tone="danger">{choose.error}</Notice>}
                      <FileButton multiple accept="application/pdf" onChange={choose.run}>
                        {({ onClick }) => (
                          <Anchor
                            component="button"
                            type="button"
                            size="sm"
                            w="fit-content"
                            underline="always"
                            onClick={onClick}
                          >
                            Replace bid
                          </Anchor>
                        )}
                      </FileButton>
                    </>
                  ) : (
                    <FileDropZone
                      accept="application/pdf"
                      problem={choose.error ?? undefined}
                      refusedLabel="Only PDFs can be sent"
                      overLabel={(count) =>
                        count > 1 ? `Drop to combine ${count} PDFs` : "Drop a PDF to review"
                      }
                      action="Choose PDFs"
                      onFiles={choose.run}
                    >
                      {hasDeclined
                        ? "You declined to bid. You can still bid."
                        : "You haven’t sent a bid yet."}
                    </FileDropZone>
                  )}
                  {(!bid || selected) && (
                    <Text size="xs" c="dimmed">
                      {teamName} can see who has bid. Your PDF stays encrypted and sealed until the
                      deadline. Allow time for the upload to finish before then.
                    </Text>
                  )}
                  {canDecline && !selected && !choose.pending && (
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

const SelectedPdf = ({ file }: { file: File }) => {
  const numbers = numberFormats(useTimeClock().region);
  const preview = useCallback(
    (link: HTMLAnchorElement | null) => {
      if (!link) {
        return;
      }
      const url = URL.createObjectURL(file.slice(0, file.size, "application/pdf"));
      link.href = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );

  return (
    <Group gap="xs">
      <Anchor
        ref={preview}
        target="_blank"
        rel="noopener noreferrer"
        size="sm"
        className={classes.description}
      >
        Preview {file.name}
      </Anchor>
      <Text size="sm" c="dimmed">
        {numbers.fileSize(file.size)}
      </Text>
    </Group>
  );
};

const ZSentSchema = z.object({
  isReceiptSent: z.boolean(),
});

const ZRefusalSchema = z.object({
  error: z.string(),
});

export const BidLinkEnded = () => (
  <StatusPage icon={LinkBreakIcon} title="This link no longer works">
    Use the link in the latest email you were sent, or ask whoever invited you for a new one.
  </StatusPage>
);
