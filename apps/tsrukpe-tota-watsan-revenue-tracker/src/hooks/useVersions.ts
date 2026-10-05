import { useEffect, useState, useCallback } from 'react';
import { getVersions, GetVersionsOutputType } from 'zitejs/api';

export type AppVersion = GetVersionsOutputType['versions'][0];

export function formatVersionDate(d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!d) return '';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', opts);
}

export function useVersions() {
  const [versions, setVersions] = useState<AppVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(() => {
    setLoading(true);
    getVersions({}).then((r) => setVersions(r.versions)).catch(() => {}).finally(() => setLoading(false));
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { versions, loading, reload, current: versions[0] as AppVersion | undefined };
}
