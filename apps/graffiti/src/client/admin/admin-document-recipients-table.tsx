import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import { LocalTime } from "@graffiti/ui/components/common/local-time";
import { Badge } from "@graffiti/ui/primitives/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@graffiti/ui/primitives/table";
import { Box } from "@mantine/core";
import { CaretDownIcon } from "@phosphor-icons/react";
import { Fragment, useState } from "react";
import { match } from "ts-pattern";

import { AdminDocumentRecipientItemTable } from "./admin-document-recipient-item-table";
import type { RecipientItemProps } from "./admin-document-recipient-item-table";

import classes from "../ui/tables.module.css";

export type AdminDocumentRecipientsTableProps = {
  envelopeId: string;
  isDocumentCompleted: boolean;
  recipients: Array<RecipientItemProps["recipient"]>;
};

export const AdminDocumentRecipientsTable = ({
  envelopeId,
  isDocumentCompleted,
  recipients,
}: AdminDocumentRecipientsTableProps) => {
  const [expandedRecipientIds, setExpandedRecipientIds] = useState<Array<number>>([]);

  const toggleRecipient = (recipientId: number) => {
    setExpandedRecipientIds((ids) =>
      ids.includes(recipientId) ? ids.filter((id) => id !== recipientId) : [...ids, recipientId],
    );
  };

  return (
    <Box className={classes.bordered}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Completed</TableHead>
            <TableHead>Completed At</TableHead>
            <TableHead className={classes.iconColumn} />
          </TableRow>
        </TableHeader>

        <TableBody>
          {recipients.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className={classes.emptyCell}>
                No recipients
              </TableCell>
            </TableRow>
          )}

          {recipients.map((recipient) => {
            const isExpanded = expandedRecipientIds.includes(recipient.id);

            return (
              <Fragment key={recipient.id}>
                <TableRow
                  className={classes.clickableRow}
                  data-state={isExpanded ? "open" : "closed"}
                  onClick={() => toggleRecipient(recipient.id)}
                >
                  <TableCell className={classes.strong}>{recipient.name || "-"}</TableCell>
                  <TableCell>{recipient.email}</TableCell>
                  <TableCell>
                    <Badge size="small" variant="secondary">
                      {recipient.role}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {match(recipient.signingStatus)
                      .with(SigningStatus.SIGNED, () => <>Yes</>)
                      .with(SigningStatus.REJECTED, () => <>Rejected</>)
                      .otherwise(() => (
                        <>No</>
                      ))}
                  </TableCell>
                  <TableCell>
                    {recipient.signingStatus === SigningStatus.SIGNED && recipient.signedAt ? (
                      <LocalTime date={recipient.signedAt} />
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell>
                    <CaretDownIcon
                      size={16}
                      className={classes.expandIcon}
                      data-expanded={isExpanded || undefined}
                    />
                  </TableCell>
                </TableRow>

                {isExpanded && (
                  <TableRow className={classes.detailRow}>
                    <TableCell colSpan={6} className={classes.detailCell}>
                      <AdminDocumentRecipientItemTable
                        envelopeId={envelopeId}
                        isDocumentCompleted={isDocumentCompleted}
                        recipient={recipient}
                      />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </Box>
  );
};
