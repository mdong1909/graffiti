import { Select, SelectContent, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { useRouter } from '@void/react';
import type React from 'react';
import { useMemo } from 'react';
import { useSearchParams } from '../../../src/client/use-search-params';

export type SearchParamSelector = {
  paramKey: string;
  isValueValid: (value: unknown) => boolean;
  children: React.ReactNode;
};

export const SearchParamSelector = ({ children, paramKey, isValueValid }: SearchParamSelector) => {
  const router = useRouter();
  const pathname = router.path;
  const [searchParams] = useSearchParams();

  const value = useMemo(() => {
    const p = searchParams?.get(paramKey) ?? 'all';

    return isValueValid(p) ? p : 'all';
  }, [searchParams]);

  const onValueChange = (newValue: string) => {
    if (!pathname) {
      return;
    }

    const params = new URLSearchParams(searchParams?.toString());

    params.set(paramKey, newValue);

    if (newValue === '' || newValue === 'all') {
      params.delete(paramKey);
    }

    void router.visit(`${pathname}?${params.toString()}`, { preserveScroll: true });
  };

  return (
    <Select defaultValue={value} onValueChange={onValueChange}>
      <SelectTrigger className="max-w-[200px] text-muted-foreground">
        <SelectValue />
      </SelectTrigger>

      <SelectContent position="popper">{children}</SelectContent>
    </Select>
  );
};
