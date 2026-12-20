import { IS_DOCUMENSO_CLOUD } from '@documenso/lib/constants/app';
import { AppError } from '@documenso/lib/errors/app-error';
import { trpc } from '@documenso/trpc/react';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { useNavigate } from 'react-router';

import { AdminRuleForm } from '~/components/forms/admin-rule-form';
import type { TAdminRuleFormSchema } from '~/components/forms/admin-rule-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags('Create Rule');
}

export default function AdminRuleCreatePage() {
  const { toast } = useToast();

  const navigate = useNavigate();

  const { mutateAsync: createRule } = trpc.admin.rule.create.useMutation();

  const onSubmit = async (data: TAdminRuleFormSchema) => {
    try {
      const rule = await createRule(data);

      toast({
        title: 'Rule created',
        description: `"${rule.name}" has been created.`,
        duration: 5000,
      });

      await navigate(`/admin/rules/${rule.id}`);
    } catch (error_) {
      const error = AppError.parseError(error_);

      toast({
        title: 'Something went wrong',
        description: error.message || 'We were unable to create the rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  if (!IS_DOCUMENSO_CLOUD()) {
    return null;
  }

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Create rule"
        subtitle="Choose the event that triggers the rule, the conditions it checks and the actions it takes"
      />

      <AdminRuleForm rule={null} onSubmit={onSubmit} onCancel={() => void navigate('/admin/rules')} />
    </div>
  );
}
