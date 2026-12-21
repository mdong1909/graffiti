import { ADMIN_RULE_MODES } from '@graffiti/lib/constants/admin-rules';
import { ADMIN_RULE_MODE_MAP } from '@graffiti/lib/constants/admin-rules-translations';
import type { TAdminRuleMode } from '@graffiti/lib/types/admin-rules';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@graffiti/ui/primitives/dropdown-menu';
import { Switch } from '@graffiti/ui/primitives/switch';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Link } from '@void/react';
import { ArrowDownIcon, ArrowUpIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useFateClient } from 'react-fate';

import type { AdminRuleItem } from '~/client/admin/admin-rule-record';
import { AdminResultView, AdminRuleView } from '~/client/admin/rules-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { AdminRuleDeleteDialog } from '~/components/dialogs/admin-rule-delete-dialog';
import { AdminRuleModeBadge, AdminRuleTriggerBadge } from '~/components/general/admin-rules/admin-rule-badges';
import { AdminRuleLastMatch } from '~/components/general/admin-rules/admin-rule-last-match';

export type AdminRulesTableProps = {
  /**
   * The rules to show, already filtered by the page.
   */
  rules: Array<AdminRuleItem>;
  /**
   * Every rule id in priority order, including rules the filters hide.
   */
  allRuleIds: Array<string>;
  /**
   * Reloads the list after a rule is reordered or deleted.
   */
  onRulesChanged: () => Promise<void>;
  hasFilters: boolean;
  onClearFilters: () => void;
};

export const AdminRulesTable = ({
  rules,
  allRuleIds,
  onRulesChanged,
  hasFilters,
  onClearFilters,
}: AdminRulesTableProps) => {
  const { toast } = useToast();

  const fate = useFateClient();

  const [isReordering, setIsReordering] = useState(false);

  const onModeChange = async (rule: AdminRuleItem, nextMode: TAdminRuleMode) => {
    try {
      await unwrapMutation(
        fate.mutations.adminRule.update({
          input: {
            ruleId: rule.id,
            data: {
              mode: nextMode,
            },
          },
          view: AdminRuleView,
        }),
      );

      toast({
        title: 'Rule updated',
        description: `"${rule.name}" is now set to ${ADMIN_RULE_MODE_MAP[nextMode]}.`,
        duration: 3000,
      });
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'We were unable to update the rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  // Swaps the rule with its visible neighbour within the full order, so moving also works in a
  // filtered list. Filtering by trigger is where it matters, since only rules on the same trigger
  // run against each other.
  const onMoveRule = async (ruleId: string, direction: 'up' | 'down') => {
    const visibleIndex = rules.findIndex((rule) => rule.id === ruleId);

    if (visibleIndex === -1) {
      return;
    }

    const neighbour = direction === 'up' ? rules[visibleIndex - 1] : rules[visibleIndex + 1];

    // The first rule can't move up, and the last can't move down.
    if (!neighbour) {
      return;
    }

    const ruleIds = [...allRuleIds];
    const index = ruleIds.indexOf(ruleId);
    const neighbourIndex = ruleIds.indexOf(neighbour.id);

    if (index === -1 || neighbourIndex === -1) {
      return;
    }

    [ruleIds[index], ruleIds[neighbourIndex]] = [ruleIds[neighbourIndex], ruleIds[index]];

    setIsReordering(true);

    try {
      await unwrapMutation(
        fate.mutations.adminRule.reorder({
          input: {
            ruleIds,
          },
          view: AdminResultView,
        }),
      );

      await onRulesChanged();
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'We were unable to reorder the rules. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsReordering(false);
    }
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Rule',
        cell: ({ row }) => (
          <div className="flex max-w-[12rem] flex-col gap-1 md:max-w-[18rem]">
            <Link
              href={`/admin/rules/${row.original.id}`}
              className="truncate font-semibold text-foreground/80 hover:underline"
              title={row.original.name}
            >
              {row.original.name}
            </Link>

            {row.original.description && (
              <span className="truncate text-muted-foreground text-xs" title={row.original.description}>
                {row.original.description}
              </span>
            )}
          </div>
        ),
      },
      {
        header: 'Trigger',
        cell: ({ row }) => (
          <div className="flex flex-col items-start gap-1">
            <AdminRuleTriggerBadge trigger={row.original.trigger} />

            {row.original.exemptOrganisations.length > 0 && (
              <span
                className="text-muted-foreground text-xs"
                title={row.original.exemptOrganisations.map((organisation) => organisation.name).join(', ')}
              >
                {row.original.exemptOrganisations.length === 1
                  ? `${row.original.exemptOrganisations.length} exempt organisation`
                  : `${row.original.exemptOrganisations.length} exempt organisations`}
              </span>
            )}
          </div>
        ),
      },
      {
        header: 'Mode',
        cell: ({ row }) => <AdminRuleModeBadge mode={row.original.mode} />,
      },
      {
        header: 'Matches (7d)',
        cell: ({ row }) => <span className="tabular-nums">{row.original.matchCountLast7Days}</span>,
      },
      {
        header: 'Last match',
        cell: ({ row }) => (
          <AdminRuleLastMatch lastMatchedAt={row.original.lastMatchedAt} ruleCreatedAt={row.original.createdAt} />
        ),
      },
      {
        header: 'Enabled',
        // Switching a rule back on starts it in monitor mode, so it never starts enforcing by accident.
        cell: ({ row }) => (
          <Switch
            checked={row.original.mode !== 'DISABLED'}
            onCheckedChange={async (checked) => onModeChange(row.original, checked ? 'MONITOR' : 'DISABLED')}
            aria-label="Toggle rule"
          />
        ),
      },
      {
        header: 'Actions',
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              disabled={row.index === 0 || isReordering}
              onClick={async () => onMoveRule(row.original.id, 'up')}
              title="Move up"
            >
              <ArrowUpIcon className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              disabled={row.index === rules.length - 1 || isReordering}
              onClick={async () => onMoveRule(row.original.id, 'down')}
              title="Move down"
            >
              <ArrowDownIcon className="h-4 w-4" />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0" title="Rule actions">
                  <MoreHorizontalIcon className="h-5 w-5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent className="w-52" align="end" forceMount>
                <DropdownMenuLabel>Actions</DropdownMenuLabel>

                <DropdownMenuItem asChild>
                  <Link href={`/admin/rules/${row.original.id}`}>
                    <PencilIcon className="mr-2 h-4 w-4" />
                    Edit
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuLabel>Set mode</DropdownMenuLabel>

                {ADMIN_RULE_MODES.map((option) => (
                  <DropdownMenuItem
                    key={option}
                    disabled={row.original.mode === option}
                    onClick={async () => onModeChange(row.original, option)}
                  >
                    {ADMIN_RULE_MODE_MAP[option]}
                  </DropdownMenuItem>
                ))}

                <DropdownMenuSeparator />

                <AdminRuleDeleteDialog
                  ruleId={row.original.id}
                  ruleName={row.original.name}
                  onDeleted={onRulesChanged}
                  trigger={
                    <DropdownMenuItem asChild onSelect={(event) => event.preventDefault()}>
                      <div>
                        <Trash2Icon className="mr-2 h-4 w-4" />
                        Delete
                      </div>
                    </DropdownMenuItem>
                  }
                />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ] satisfies Array<DataTableColumnDef<AdminRuleItem>>;
  }, [rules, allRuleIds, isReordering]);

  return (
    <DataTable
      columns={columns}
      data={rules}
      hasFilters={hasFilters}
      onClearFilters={onClearFilters}
      emptyState={
        hasFilters ? undefined : (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <p className="font-medium text-sm">No rules yet</p>
            <p className="text-muted-foreground text-sm">
              Create a rule to automatically respond to events across the platform.
            </p>
          </div>
        )
      }
    />
  );
};
