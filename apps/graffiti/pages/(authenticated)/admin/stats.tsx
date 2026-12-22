import { Box, Title } from '@mantine/core';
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

import { MonthlyActiveUsersChart } from '~/components/general/admin-monthly-active-user-charts';
import { AdminStatsSignerConversionChart } from '~/components/general/admin-stats-signer-conversion-chart';
import { AdminStatsUsersWithDocumentsChart } from '~/components/general/admin-stats-users-with-documents';
import { CardMetric } from '~/components/general/metric-card';
import { SettingsHeader } from '~/components/general/settings-header';
import classes from '~/components/pages/admin/admin-pages.module.css';

import { version } from '../../../package.json';
import type { Props } from './stats.server';

export default function AdminStatsPage({
  usersCount,
  docStats,
  recipientStats,
  signerConversionMonthly,
  monthlyUsersWithDocuments,
  monthlyActiveUsers,
}: Props) {
  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Instance Stats"
        subtitle="Users, documents and signing activity across this instance"
      />

      <Box mt="md" className={classes.metricGrid}>
        <CardMetric icon={Users} title="Total Users" value={usersCount} />
        <CardMetric icon={File} title="Total Documents" value={docStats.ALL} />

        <CardMetric icon={FileCog} title="App Version" value={`v${version}`} />
      </Box>

      <Box mt="4rem">
        <div>
          <Title order={3} size="h4">
            Document metrics
          </Title>

          <Box mt="md" mb="xl" className={classes.twoColGrid}>
            <CardMetric icon={FileEdit} title="Drafted Documents" value={docStats.DRAFT} />
            <CardMetric icon={FileClock} title="Pending Documents" value={docStats.PENDING} />
            <CardMetric icon={FileCheck} title="Completed Documents" value={docStats.COMPLETED} />
          </Box>
        </div>

        <div>
          <Title order={3} size="h4">
            Recipients metrics
          </Title>

          <Box mt="md" mb="xl" className={classes.twoColGrid}>
            <CardMetric icon={UserSquare2} title="Total Recipients" value={recipientStats.TOTAL_RECIPIENTS} />
            <CardMetric icon={Mail} title="Documents Received" value={recipientStats.SENT} />
            <CardMetric icon={MailOpen} title="Documents Viewed" value={recipientStats.OPENED} />
            <CardMetric icon={PenTool} title="Signatures Collected" value={recipientStats.SIGNED} />
          </Box>
        </div>
      </Box>

      <Box mt="4rem">
        <Title order={3} size="h4">
          Charts
        </Title>
        <Box mt="lg" className={classes.chartGrid}>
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
        </Box>
      </Box>
    </div>
  );
}
