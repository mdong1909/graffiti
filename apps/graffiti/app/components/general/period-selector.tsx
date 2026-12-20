import type { PeriodSelectorValue } from '@graffiti/lib/server-only/document/find-documents';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { useRouter } from '@void/react';
import { useMemo } from 'react';
import { useSearchParams } from '../../../src/client/use-search-params';

const isPeriodSelectorValue = (value: unknown): value is PeriodSelectorValue => {
  return ['', '7d', '14d', '30d'].some((period) => period === value);
};

export const PeriodSelector = () => {
  const router = useRouter();
  const pathname = router.path;
  const [searchParams] = useSearchParams();

  const period = useMemo(() => {
    const p = searchParams?.get('period') ?? 'all';

    return isPeriodSelectorValue(p) ? p : 'all';
  }, [searchParams]);

  const onPeriodChange = (newPeriod: string) => {
    if (!pathname) {
      return;
    }

    const params = new URLSearchParams(searchParams?.toString());

    params.set('period', newPeriod);

    if (newPeriod === '' || newPeriod === 'all') {
      params.delete('period');
    }

    void router.visit(`${pathname}?${params.toString()}`, { preserveScroll: true });
  };

  return (
    <Select defaultValue={period} onValueChange={onPeriodChange}>
      <SelectTrigger className="max-w-[200px] text-muted-foreground">
        <SelectValue />
      </SelectTrigger>

      <SelectContent position="popper">
        <SelectItem value="all">All Time</SelectItem>
        <SelectItem value="7d">Last 7 days</SelectItem>
        <SelectItem value="14d">Last 14 days</SelectItem>
        <SelectItem value="30d">Last 30 days</SelectItem>
      </SelectContent>
    </Select>
  );
};
