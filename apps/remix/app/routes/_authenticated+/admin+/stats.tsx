import { getDocumentStats } from '@documenso/lib/server-only/admin/get-documents-stats';
import { getRecipientsStats } from '@documenso/lib/server-only/admin/get-recipients-stats';
import {
  getMonthlyActiveUsers,
  getUsersCount,
  getUserWithSignedDocumentMonthlyGrowth,
} from '@documenso/lib/server-only/admin/get-users-stats';
import { LicenseClient } from '@documenso/lib/server-only/license/license-client';
import { getSignerConversionMonthly } from '@documenso/lib/server-only/user/get-signer-conversion';
import {
  File,
  FileCheck,
  FileClock,
  FileCog,
  FileEdit,
  Mail,
  MailOpen,
  PenTool,
  UserSquare2,
  Users,
} from 'lucide-react';

import { AdminLicenseCard } from '~/components/general/admin-license-card';
import { MonthlyActiveUsersChart } from '~/components/general/admin-monthly-active-user-charts';
import { AdminStatsSignerConversionChart } from '~/components/general/admin-stats-signer-conversion-chart';
import { AdminStatsUsersWithDocumentsChart } from '~/components/general/admin-stats-users-with-documents';
import { CardMetric } from '~/components/general/metric-card';
import { SettingsHeader } from '~/components/general/settings-header';

import { version } from '../../../../package.json';
import type { Route } from './+types/stats';

export async function loader() {
  const [
    usersCount,
    docStats,
    recipientStats,
    signerConversionMonthly,
    monthlyUsersWithDocuments,
    monthlyActiveUsers,
    licenseData,
  ] = await Promise.all([
    getUsersCount(),
    getDocumentStats(),
    getRecipientsStats(),
    getSignerConversionMonthly(),
    getUserWithSignedDocumentMonthlyGrowth(),
    getMonthlyActiveUsers(),
    LicenseClient.getInstance()?.getCachedLicense(),
  ]);

  return {
    usersCount,
    docStats,
    recipientStats,
    signerConversionMonthly,
    monthlyUsersWithDocuments,
    monthlyActiveUsers,
    licenseData: licenseData || null,
  };
}

export default function AdminStatsPage({ loaderData }: Route.ComponentProps) {
  const {
    usersCount,
    docStats,
    recipientStats,
    signerConversionMonthly,
    monthlyUsersWithDocuments,
    monthlyActiveUsers,
    licenseData,
  } = loaderData;

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Instance Stats"
        subtitle="Users, documents and signing activity across this instance"
      />

      <div className="mt-4 grid flex-1 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <CardMetric icon={Users} title="Total Users" value={usersCount} />
        <CardMetric icon={File} title="Total Documents" value={docStats.ALL} />

        <CardMetric icon={FileCog} title="App Version" value={`v${version}`} />
      </div>

      <div className="mt-4 mb-8">
        <AdminLicenseCard licenseData={licenseData} />
      </div>

      <div className="mt-16 gap-8">
        <div>
          <h3 className="font-semibold text-lg">Document metrics</h3>

          <div className="mt-4 mb-8 grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
            <CardMetric icon={FileEdit} title="Drafted Documents" value={docStats.DRAFT} />
            <CardMetric icon={FileClock} title="Pending Documents" value={docStats.PENDING} />
            <CardMetric icon={FileCheck} title="Completed Documents" value={docStats.COMPLETED} />
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-lg">Recipients metrics</h3>

          <div className="mt-4 mb-8 grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
            <CardMetric icon={UserSquare2} title="Total Recipients" value={recipientStats.TOTAL_RECIPIENTS} />
            <CardMetric icon={Mail} title="Documents Received" value={recipientStats.SENT} />
            <CardMetric icon={MailOpen} title="Documents Viewed" value={recipientStats.OPENED} />
            <CardMetric icon={PenTool} title="Signatures Collected" value={recipientStats.SIGNED} />
          </div>
        </div>
      </div>

      <div className="mt-16">
        <h3 className="font-semibold text-lg">Charts</h3>
        <div className="mt-5 grid grid-cols-1 gap-8 xl:grid-cols-2">
          <MonthlyActiveUsersChart title="MAU (signed in)" data={monthlyActiveUsers} />

          <AdminStatsUsersWithDocumentsChart
            data={monthlyUsersWithDocuments}
            title="MAU (created document)"
            tooltip="Monthly Active Users: Users that created at least one Document"
          />
          <AdminStatsUsersWithDocumentsChart
            data={monthlyUsersWithDocuments}
            completed
            title="MAU (had document completed)"
            tooltip="Monthly Active Users: Users that had at least one of their documents completed"
          />
          <AdminStatsSignerConversionChart title="Signers that Signed Up" data={signerConversionMonthly} />
          <AdminStatsSignerConversionChart
            title="Total Signers that Signed Up"
            data={signerConversionMonthly}
            cummulative
          />
        </div>
      </div>
    </div>
  );
}
