import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Field, Recipient, Signature } from "@graffiti/shared/records/rows.ts";
import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import { formatDocumentAuditLogAction } from "@graffiti/shared/utils/document-audit-logs.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { Button } from "@graffiti/ui/primitives/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@graffiti/ui/primitives/collapsible";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { Divider, Fieldset, Group, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { DateTime } from "luxon";
import { Suspense, useMemo, useState } from "react";
import { useFateClient, useListView, useRequest, useView, useViews } from "react-fate";
import { useForm } from "react-hook-form";
import { z } from "zod";

import {
  AdminDocumentAuditLogListView,
  AdminDocumentAuditLogsPageView,
  AdminDocumentAuditLogView,
  AdminResultView,
  adminDocumentAuditLogsRequest,
  parseAdminAuditLog,
} from "~/client/admin/documents-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { AdminRecipientDeleteDialog } from "~/components/dialogs/admin-recipient-delete-dialog";

import classes from "./tables.module.css";

const RECIPIENT_ROLE_LABELS: Record<RecipientRole, string> = {
  [RecipientRole.SIGNER]: "Signer",
  [RecipientRole.APPROVER]: "Approver",
  [RecipientRole.CC]: "CC",
  [RecipientRole.VIEWER]: "Viewer",
  [RecipientRole.ASSISTANT]: "Assistant",
};

const ZAdminUpdateRecipientFormSchema = z.object({
  name: z.string().min(1),
  email: zEmail(),
  role: z.nativeEnum(RecipientRole),
});

type TAdminUpdateRecipientFormSchema = z.infer<typeof ZAdminUpdateRecipientFormSchema>;

export type RecipientItemProps = {
  envelopeId: string;
  isDocumentCompleted: boolean;
  recipient: Recipient & {
    fields: Array<
      Field & {
        signature: Signature | null;
      }
    >;
  };
};

export const AdminDocumentRecipientItemTable = ({
  envelopeId,
  isDocumentCompleted,
  recipient,
}: RecipientItemProps) => {
  const router = useRouter();
  const updated = useFlash();

  const [updateError, setUpdateError] = useState<string | null>(null);

  const isRecipientSigned = recipient.signingStatus === SigningStatus.SIGNED;

  let removeDisabledReason: string | undefined;

  if (isDocumentCompleted) {
    removeDisabledReason = "Recipients cannot be removed from a completed document.";
  } else if (isRecipientSigned) {
    removeDisabledReason = "This recipient has already signed and cannot be removed.";
  }

  const form = useForm<TAdminUpdateRecipientFormSchema>({
    defaultValues: {
      name: recipient.name,
      email: recipient.email,
      role: recipient.role,
    },
  });

  const fate = useFateClient();

  const columns = useMemo(() => {
    return [
      {
        header: "ID",
        accessorKey: "id",
        cell: ({ row }) => <div>{row.original.id}</div>,
      },
      {
        header: "Type",
        accessorKey: "type",
        cell: ({ row }) => <div>{row.original.type}</div>,
      },
      {
        header: "Inserted",
        accessorKey: "inserted",
        cell: ({ row }) => <div>{row.original.inserted ? "True" : "False"}</div>,
      },
      {
        header: "Value",
        accessorKey: "customText",
        cell: ({ row }) => <div>{row.original.customText}</div>,
      },
      {
        header: "Signature",
        accessorKey: "signature",
        cell: ({ row }) => (
          <div>
            {row.original.signature?.typedSignature && (
              <span>{row.original.signature.typedSignature}</span>
            )}

            {row.original.signature?.signatureImageAsBase64 && (
              <img
                src={row.original.signature.signatureImageAsBase64}
                alt="Signature"
                className={classes.signatureImage}
              />
            )}
          </div>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof recipient)["fields"][number]>>;
  }, []);

  const onUpdateRecipientFormSubmit = async ({
    name,
    email,
    role,
  }: TAdminUpdateRecipientFormSchema) => {
    setUpdateError(null);

    try {
      await unwrapMutation(
        fate.mutations.adminRecipient.update({
          input: {
            id: recipient.id,
            name,
            email,
            role,
          },
          view: AdminResultView,
        }),
      );

      updated.flash();

      await router.refresh();
    } catch (error) {
      setUpdateError(`Failed to update recipient: ${AppError.parseError(error).message}`);
    }
  };

  return (
    <div>
      <SimpleGrid cols={4} spacing="md" mb="md" fz="sm">
        <div>
          <Text span c="dimmed" inherit>
            Send Status
          </Text>
          <Text fw={500} inherit>
            {recipient.sendStatus}
          </Text>
        </div>

        <div>
          <Text span c="dimmed" inherit>
            Read Status
          </Text>
          <Text fw={500} inherit>
            {recipient.readStatus}
          </Text>
        </div>

        <div>
          <Text span c="dimmed" inherit>
            Signing Status
          </Text>
          <Text fw={500} inherit>
            {recipient.signingStatus}
          </Text>
        </div>

        <div>
          <Text span c="dimmed" inherit>
            Signing Order
          </Text>
          <Text fw={500} inherit>
            {recipient.signingOrder ?? "-"}
          </Text>
        </div>
      </SimpleGrid>

      <Divider mb="md" />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onUpdateRecipientFormSubmit)}>
          <Fieldset
            variant="unstyled"
            maw={576}
            disabled={
              form.formState.isSubmitting || recipient.signingStatus === SigningStatus.SIGNED
            }
          >
            <Stack gap="md">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Name</FormLabel>

                    <FormControl>
                      <Input {...field} />
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Email</FormLabel>

                    <FormControl>
                      <Input type="email" {...field} />
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Role</FormLabel>

                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={
                          form.formState.isSubmitting ||
                          recipient.signingStatus === SigningStatus.SIGNED
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>

                        <SelectContent>
                          {Object.values(RecipientRole).map((role) => (
                            <SelectItem key={role} value={role}>
                              {RECIPIENT_ROLE_LABELS[role]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              />
            </Stack>
          </Fieldset>

          <Group mt="md" gap="md">
            <Button
              type="submit"
              loading={form.formState.isSubmitting}
              disabled={form.formState.isSubmitting || isRecipientSigned}
            >
              {updated.isOn ? (
                <Group component="span" gap={6} wrap="nowrap">
                  <CheckIcon size={16} />
                  Recipient updated
                </Group>
              ) : (
                "Update Recipient"
              )}
            </Button>

            <AdminRecipientDeleteDialog
              recipientId={recipient.id}
              recipientName={recipient.name}
              recipientEmail={recipient.email}
              disabledReason={removeDisabledReason}
            />

            <ControlNote>{updateError}</ControlNote>
          </Group>
        </form>
      </Form>

      <Divider my="md" />

      <Title order={2} size="lg" fw={600} mb="md">
        Fields
      </Title>

      <DataTable className={classes.surface} columns={columns} data={recipient.fields} />

      <Divider my="md" />

      <RecipientActivity envelopeId={envelopeId} recipientId={recipient.id} />
    </div>
  );
};

const RecipientActivity = ({
  envelopeId,
  recipientId,
}: {
  envelopeId: string;
  recipientId: number;
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Group justify="space-between" mb="md">
        <Title order={2} size="lg" fw={600}>
          Activity
        </Title>

        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm">
            {isOpen ? <>Hide</> : <>Show</>}
          </Button>
        </CollapsibleTrigger>
      </Group>

      <CollapsibleContent>
        {isOpen && (
          <Suspense fallback={<RecipientActivityTable auditLogs={[]} isLoading />}>
            <RecipientActivityLogs envelopeId={envelopeId} recipientId={recipientId} />
          </Suspense>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
};

const RecipientActivityLogs = ({
  envelopeId,
  recipientId,
}: {
  envelopeId: string;
  recipientId: number;
}) => {
  const { adminDocumentAuditLogs: auditLogsPageRef } = useRequest(
    adminDocumentAuditLogsRequest({
      envelopeId,
      recipientId,
      perPage: 50,
    }),
  );

  const auditLogsPage = useView(AdminDocumentAuditLogsPageView, auditLogsPageRef);
  const [items = []] = useListView(AdminDocumentAuditLogListView, auditLogsPage?.auditLogs);
  const auditLogs = useViews(
    AdminDocumentAuditLogView,
    items.map(({ node }) => node),
  );

  return (
    <RecipientActivityTable
      auditLogs={auditLogs.map(({ auditLog }) => parseAdminAuditLog(auditLog))}
      isLoading={false}
    />
  );
};

const RecipientActivityTable = ({
  auditLogs,
  isLoading,
}: {
  auditLogs: Array<TDocumentAuditLog>;
  isLoading: boolean;
}) => {
  const columns = useMemo(() => {
    return [
      {
        header: "Date",
        accessorKey: "createdAt",
        cell: ({ row }) => formatDate(row.original.createdAt, DateTime.DATETIME_MED),
      },
      {
        header: "Action",
        accessorKey: "type",
        cell: ({ row }) => formatDocumentAuditLogAction(row.original).description,
      },
      {
        header: "IP Address",
        accessorKey: "ipAddress",
        cell: ({ row }) => row.original.ipAddress ?? "-",
      },
    ] satisfies Array<DataTableColumnDef<TDocumentAuditLog>>;
  }, []);

  return (
    <DataTable
      className={classes.surface}
      columns={columns}
      data={auditLogs}
      skeleton={{ enable: isLoading, rows: 3 }}
    />
  );
};
