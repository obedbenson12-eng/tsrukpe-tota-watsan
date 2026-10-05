import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Lists app versions, newest first',
  inputSchema: z.object({}),
  outputSchema: z.object({
    versions: z.array(z.object({
      id: z.string(),
      versionNumber: z.string(),
      releaseDate: z.string(),
      title: z.string(),
      changes: z.array(z.string()),
    })),
  }),
  execute: async () => {
    const { records } = await zite.appVersions.findAll({ limit: 500 });
    const versions = records
      .map((r) => ({
        id: r.id,
        versionNumber: r.versionNumber ?? '',
        releaseDate: r.releaseDate ? String(r.releaseDate).slice(0, 10) : '',
        title: r.title ?? '',
        changes: (r.changes ?? '').split('\n').map((l) => l.trim()).filter(Boolean),
      }))
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || b.versionNumber.localeCompare(a.versionNumber, undefined, { numeric: true }));
    return { versions };
  },
});
