import { IS_GRAFFITI_CLOUD } from '@graffiti/lib/constants/app';
import { AppError } from '@graffiti/lib/errors/app-error';
import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Link, useRouter } from '@void/react';
import { useMemo, useState } from 'react';
import { useFateClient, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import type { FatePageMode } from 'void-fate/react';

import { toAdminRuleItem } from '~/client/admin/admin-rule-record';
import { AdminRuleView, RULE_PAGE_MATCHES_PER_PAGE, adminRuleRequest } from '~/client/admin/rules-views';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { AdminRuleDeleteDialog } from '~/components/dialogs/admin-rule-delete-dialog';
import { AdminRuleForm } from '~/components/forms/admin-rule-form';
import type { TAdminRuleFormSchema } from '~/components/forms/admin-rule-form';
import { AdminRuleModeBadge } from '~/components/general/admin-rules/admin-rule-badges';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminRuleMatchesTable } from '~/components/tables/admin-rule-matches-table';

import type { Props } from './[id].server';

export default function AdminRuleEditPage({ ruleId, ...page }: Props) {
  if (!IS_GRAFFITI_CLOUD()) {
    return null;
  }

  return (
    <AppFatePage {...page} record={ruleId}>
      {(mode) => <AdminRuleEditPageContent ruleId={ruleId} mode={mode} />}
    </AppFatePage>
  );
}

const AdminRuleEditPageContent = ({ ruleId, mode }: { ruleId: string; mode: FatePageMode }) => {
  const { toast } = useToast();

  const router = useRouter();

  const fate = useFateClient();

  const { adminRule: ruleRef } = usePageRequest(adminRuleRequest(ruleId), { mode });
  const ruleRecord = useView(AdminRuleView, ruleRef);
  const rule = useMemo(() => (ruleRecord ? toAdminRuleItem(ruleRecord) : null), [ruleRecord]);

  const [matchesPage, setMatchesPage] = useState({ page: 1, perPage: RULE_PAGE_MATCHES_PER_PAGE });

  if (!rule) {
    return (
      <GenericErrorLayout
        errorCode={404}
        errorCodeMap={{
          404: {
            heading: 'Rule not found',
            subHeading: '404 Rule not found',
            message: 'The rule you are looking for may have been removed, renamed or may have never existed.',
          },
        }}
        primaryButton={
          <Button asChild>
            <Link href="/admin/rules">Go back</Link>
          </Button>
        }
        secondaryButton={null}
      />
    );
  }

  const onSubmit = async (data: TAdminRuleFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.adminRule.update({
          input: {
            ruleId: rule.id,
            data,
          },
          view: AdminRuleView,
        }),
      );

      toast({
        title: 'Rule updated',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      toast({
        title: 'Something went wrong',
        description: error.message || 'We were unable to save the rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div>
      <SettingsHeader
        hideDivider
        title={rule.name}
        badge={<AdminRuleModeBadge mode={rule.mode} />}
        subtitle={rule.description || <>Edit the rule's trigger, conditions and actions</>}
      >
        <AdminRuleDeleteDialog
          ruleId={rule.id}
          ruleName={rule.name}
          onDeleted={() => void router.visit('/admin/rules')}
        />
      </SettingsHeader>

      <AdminRuleForm key={rule.id} rule={rule} onSubmit={onSubmit} onCancel={() => void router.visit('/admin/rules')} />

      <div className="mt-16">
        <SettingsHeader
          hideDivider
          title="Recent matches"
          subtitle="Events this rule matched recently, including monitor mode evaluations."
        />

        <AdminRuleMatchesTable
          filters={{
            ruleId,
            page: matchesPage.page,
            perPage: matchesPage.perPage,
          }}
          onPaginationChange={(page, perPage) => setMatchesPage({ page, perPage })}
        />
      </div>
    </div>
  );
};
