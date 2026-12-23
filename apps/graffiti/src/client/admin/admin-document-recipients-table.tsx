import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import { Badge } from "@graffiti/ui/Badge";
import { Box, Table } from "@mantine/core";
import { CaretDownIcon } from "@phosphor-icons/react";
import { Fragment, useState } from "react";
import { match } from "ts-pattern";

import { LocalTime } from "~/client/ui/local-time";

import { AdminDocumentRecipientItemTable } from "./admin-document-recipient-item-table";
import type { RecipientItemProps } from "./admin-document-recipient-item-table";

import classes from "../ui/tables.module.css";

export type AdminDocumentRecipientsTableProps = {
  envelopeId: string;
  isDraft: boolean;
  recipients: Array<RecipientItemProps["recipient"]>;
};

export const AdminDocumentRecipientsTable = ({
  envelopeId,
  isDraft,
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
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Name</Table.Th>
            <Table.Th>Email</Table.Th>
            <Table.Th>Role</Table.Th>
            <Table.Th>Completed</Table.Th>
            <Table.Th>Completed At</Table.Th>
            <Table.Th className={classes.iconColumn} />
          </Table.Tr>
        </Table.Thead>

        <Table.Tbody>
          {recipients.length === 0 && (
            <Table.Tr>
              <Table.Td colSpan={6} className={classes.emptyCell}>
                No recipients
              </Table.Td>
            </Table.Tr>
          )}

          {recipients.map((recipient) => {
            const isExpanded = expandedRecipientIds.includes(recipient.id);

            return (
              <Fragment key={recipient.id}>
                <Table.Tr
                  className={classes.clickableRow}
                  data-state={isExpanded ? "open" : "closed"}
                  onClick={() => toggleRecipient(recipient.id)}
                >
                  <Table.Td className={classes.strong}>{recipient.name || "-"}</Table.Td>
                  <Table.Td>{recipient.email}</Table.Td>
                  <Table.Td>
                    <Badge size="xs" tone="info">
                      {recipient.role}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    {match(recipient.signingStatus)
                      .with(SigningStatus.SIGNED, () => <>Yes</>)
                      .with(SigningStatus.REJECTED, () => <>Rejected</>)
                      .otherwise(() => (
                        <>No</>
                      ))}
                  </Table.Td>
                  <Table.Td>
                    {recipient.signingStatus === SigningStatus.SIGNED && recipient.signedAt ? (
                      <LocalTime date={recipient.signedAt} />
                    ) : (
                      "-"
                    )}
                  </Table.Td>
                  <Table.Td>
                    <CaretDownIcon
                      size={16}
                      className={classes.expandIcon}
                      data-expanded={isExpanded || undefined}
                    />
                  </Table.Td>
                </Table.Tr>

                {isExpanded && (
                  <Table.Tr className={classes.detailRow}>
                    <Table.Td colSpan={6} className={classes.detailCell}>
                      <AdminDocumentRecipientItemTable
                        envelopeId={envelopeId}
                        isDraft={isDraft}
                        recipient={recipient}
                      />
                    </Table.Td>
                  </Table.Tr>
                )}
              </Fragment>
            );
          })}
        </Table.Tbody>
      </Table>
    </Box>
  );
};
