import { TeamMemberRole } from '@graffiti/db/enums';
import { downloadFile } from '@graffiti/lib/client-only/download-file';
import { TEAM_MEMBER_ROLE_HIERARCHY } from '@graffiti/lib/constants/teams';
import { TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { ZCreateTeamMemberInvitesRequestSchema } from '@graffiti/lib/types/team/create-team-member-invites.types';
import type { TCreateTeamMemberInvitesRequest } from '@graffiti/lib/types/team/create-team-member-invites.types';
import { logger } from '@graffiti/lib/utils/logger';
import { parseOneOf } from '@graffiti/lib/utils/one-of';
import { zEmail } from '@graffiti/lib/utils/zod';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Card, CardContent } from '@graffiti/ui/primitives/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@graffiti/ui/primitives/tabs';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as DialogPrimitive from '@radix-ui/react-dialog';
import { Download, Mail, MailIcon, PlusCircle, Trash, Upload, UsersIcon } from 'lucide-react';
import Papa from 'papaparse';
import type { ParseResult } from 'papaparse';
import { useEffect, useRef, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { notifyTeamDataChanged } from '~/client/team/team-data-changed';
import { TeamIdView } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

export type TeamMemberInviteDialogProps = {
  trigger?: React.ReactNode;
} & Omit<DialogPrimitive.DialogProps, 'children'>;

const ZInviteTeamMembersFormSchema = z
  .object({
    invitations: ZCreateTeamMemberInvitesRequestSchema.shape.invitations,
  })
  // Display exactly which rows are duplicates.
  .superRefine((items, ctx) => {
    const uniqueEmails = new Map<string, number>();

    for (const [index, invitation] of items.invitations.entries()) {
      const email = invitation.email.toLowerCase();

      const firstFoundIndex = uniqueEmails.get(email);

      if (firstFoundIndex === undefined) {
        uniqueEmails.set(email, index);
        continue;
      }

      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Emails must be unique',
        path: ['invitations', index, 'email'],
      });

      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Emails must be unique',
        path: ['invitations', firstFoundIndex, 'email'],
      });
    }
  });

type TInviteTeamMembersFormSchema = z.infer<typeof ZInviteTeamMembersFormSchema>;

const TAB_TYPES = ['INDIVIDUAL', 'BULK'] as const;

type TabTypes = (typeof TAB_TYPES)[number];

const ZImportTeamMemberSchema = z.array(
  z.object({
    email: zEmail(),
    role: z.nativeEnum(TeamMemberRole),
  }),
);

const downloadTemplate = () => {
  const data = [
    { email: 'admin@example.com', role: 'Admin' },
    { email: 'manager@example.com', role: 'Manager' },
    { email: 'member@example.com', role: 'Member' },
  ];

  const csvContent = 'Email address,Role\n' + data.map((row) => `${row.email},${row.role}`).join('\n');

  const blob = new Blob([csvContent], {
    type: 'text/csv',
  });

  downloadFile({
    filename: 'graffiti-team-member-invites-template.csv',
    data: blob,
  });
};

export const TeamMemberInviteDialog = ({ trigger, ...props }: TeamMemberInviteDialogProps) => {
  const [open, setOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [invitationType, setInvitationType] = useState<TabTypes>('INDIVIDUAL');

  const { toast } = useToast();

  const team = useCurrentTeam();

  const form = useForm<TInviteTeamMembersFormSchema>({
    resolver: zodResolver(ZInviteTeamMembersFormSchema),
    defaultValues: {
      invitations: [
        {
          email: '',
          role: TeamMemberRole.MEMBER,
        },
      ],
    },
  });

  const {
    append: appendTeamMemberInvite,
    fields: teamMemberInvites,
    remove: removeTeamMemberInvite,
  } = useFieldArray({
    control: form.control,
    name: 'invitations',
  });

  const fate = useFateClient();

  const createTeamMemberInvites = async (input: TCreateTeamMemberInvitesRequest) => {
    await unwrapMutation(
      fate.mutations.team.inviteMembers({
        input,
        view: TeamIdView,
      }),
    );

    notifyTeamDataChanged();
  };

  const onAddTeamMemberInvite = () => {
    appendTeamMemberInvite({
      email: '',
      role: TeamMemberRole.MEMBER,
    });
  };

  const onFormSubmit = async ({ invitations }: TInviteTeamMembersFormSchema) => {
    try {
      await createTeamMemberInvites({
        teamId: team.id,
        invitations,
      });

      toast({
        title: 'Success',
        description: 'Team invitations have been sent.',
        duration: 5000,
      });

      setOpen(false);
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to invite team members. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    if (!open) {
      form.reset();
      setInvitationType('INDIVIDUAL');
    }
  }, [open, form]);

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) {
      return;
    }

    const csvFile = e.target.files[0];

    Papa.parse(csvFile, {
      skipEmptyLines: true,
      comments: 'Work email,Job title',
      complete: (results: ParseResult<Array<string>>) => {
        const members = results.data.map((row) => {
          const [email, role] = row;

          return {
            email: email.trim(),
            role: role.trim().toUpperCase(),
          };
        });

        // Remove the first row if it contains the headers.
        if (members.length > 1 && members[0].role.toUpperCase() === 'ROLE') {
          members.shift();
        }

        try {
          const importedInvitations = ZImportTeamMemberSchema.parse(members);

          form.setValue('invitations', importedInvitations);
          form.clearErrors('invitations');

          setInvitationType('INDIVIDUAL');
        } catch (error) {
          logger.error(error);

          toast({
            title: 'Something went wrong',
            description: 'Please check the CSV file and make sure it is according to our format',
            variant: 'destructive',
          });
        }
      },
    });
  };

  return (
    <Dialog {...props} open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button variant="secondary">Invite member</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Invite team members</DialogTitle>

          <DialogDescription className="mt-4">
            An email containing an invitation will be sent to each member.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          defaultValue="INDIVIDUAL"
          value={invitationType}
          onValueChange={(value) => setInvitationType(parseOneOf(TAB_TYPES, value))}
        >
          <TabsList className="w-full">
            <TabsTrigger value="INDIVIDUAL" className="w-full hover:text-foreground">
              <MailIcon size={20} className="mr-2" />
              Invite Members
            </TabsTrigger>

            <TabsTrigger value="BULK" className="w-full hover:text-foreground">
              <UsersIcon size={20} className="mr-2" /> Bulk Import
            </TabsTrigger>
          </TabsList>

          <TabsContent value="INDIVIDUAL">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onFormSubmit)}>
                <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
                  <div className="custom-scrollbar -m-1 max-h-[60vh] space-y-4 overflow-y-auto p-1">
                    {teamMemberInvites.map((teamMemberInvite, index) => (
                      <div className="flex w-full flex-row space-x-4" key={teamMemberInvite.id}>
                        <FormField
                          control={form.control}
                          name={`invitations.${index}.email`}
                          render={({ field }) => (
                            <FormItem className="w-full">
                              {index === 0 && <FormLabel required>Email address</FormLabel>}
                              <FormControl>
                                <Input className="bg-background" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`invitations.${index}.role`}
                          render={({ field }) => (
                            <FormItem className="w-full">
                              {index === 0 && <FormLabel required>Role</FormLabel>}
                              <FormControl>
                                <Select {...field} onValueChange={field.onChange}>
                                  <SelectTrigger className="max-w-[200px] text-muted-foreground">
                                    <SelectValue />
                                  </SelectTrigger>

                                  <SelectContent position="popper">
                                    {TEAM_MEMBER_ROLE_HIERARCHY[team.currentTeamRole].map((role) => (
                                      <SelectItem key={role} value={role}>
                                        {TEAM_MEMBER_ROLE_MAP[role] ?? role}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <button
                          type="button"
                          className={cn(
                            'inline-flex h-10 w-10 items-center justify-start text-slate-500 hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50',
                            index === 0 ? 'mt-8' : 'mt-0',
                          )}
                          disabled={teamMemberInvites.length === 1}
                          onClick={() => removeTeamMemberInvite(index)}
                        >
                          <Trash className="h-5 w-5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-fit"
                    onClick={() => onAddTeamMemberInvite()}
                  >
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add more
                  </Button>

                  <DialogFooter>
                    <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                      Cancel
                    </Button>

                    <Button type="submit" loading={form.formState.isSubmitting}>
                      {!form.formState.isSubmitting && <Mail className="mr-2 h-4 w-4" />}
                      Invite
                    </Button>
                  </DialogFooter>
                </fieldset>
              </form>
            </Form>
          </TabsContent>

          <TabsContent value="BULK">
            <div className="mt-4 space-y-4">
              <Card gradient className="h-32">
                <CardContent
                  className="flex h-full cursor-pointer flex-col items-center justify-center rounded-lg p-0 text-muted-foreground/80 transition-colors hover:text-muted-foreground/90"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-5 w-5" />

                  <p className="mt-1 text-sm">Click here to upload</p>

                  <input onChange={onFileInputChange} type="file" ref={fileInputRef} accept=".csv" hidden />
                </CardContent>
              </Card>

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={downloadTemplate}>
                  <Download className="mr-2 h-4 w-4" />
                  Template
                </Button>
              </DialogFooter>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
