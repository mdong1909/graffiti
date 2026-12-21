import { IS_GRAFFITI_CLOUD } from '@graffiti/lib/constants/app';
import { AppError } from '@graffiti/lib/errors/app-error';
import { trpc } from '@graffiti/trpc/react';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useRouter } from '@void/react';

import { AdminRuleForm } from '~/components/forms/admin-rule-form';
import type { TAdminRuleFormSchema } from '~/components/forms/admin-rule-form';
import { SettingsHeader } from '~/components/general/settings-header';

export default function AdminRuleCreatePage() {
  const { toast } = useToast();

  const router = useRouter();

  const { mutateAsync: createRule } = trpc.admin.rule.create.useMutation();

  const onSubmit = async (data: TAdminRuleFormSchema) => {
    try {
      const rule = await createRule(data);

      toast({
        title: 'Rule created',
        description: `"${rule.name}" has been created.`,
        duration: 5000,
      });

      await router.visit(`/admin/rules/${rule.id}`);
    } catch (error_) {
      const error = AppError.parseError(error_);

      toast({
        title: 'Something went wrong',
        description: error.message || 'We were unable to create the rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  if (!IS_GRAFFITI_CLOUD()) {
    return null;
  }

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Create rule"
        subtitle="Choose the event that triggers the rule, the conditions it checks and the actions it takes"
      />

      <AdminRuleForm rule={null} onSubmit={onSubmit} onCancel={() => void router.visit('/admin/rules')} />
    </div>
  );
}
