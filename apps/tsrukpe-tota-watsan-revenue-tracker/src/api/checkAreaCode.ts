import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Checks whether an area code is already registered to another customer',
  inputSchema: z.object({ areaCode: z.string(), excludeId: z.string().optional() }),
  outputSchema: z.object({ taken: z.boolean(), takenBy: z.string().optional() }),
  execute: async ({ input }) => {
    const code = input.areaCode.replace(/\s+/g, '').toUpperCase();
    if (!code) return { taken: false };
    const res = await zite.sql({
      query: `SELECT id, "fullName" FROM "customers" WHERE UPPER(REGEXP_REPLACE(COALESCE("areaCode",''), '\\s+', '', 'g')) = $1 LIMIT 10`,
      params: [code],
    });
    const other = (res.rows as { id: string; fullName: string }[]).find((r) => r.id !== input.excludeId);
    return other ? { taken: true, takenBy: other.fullName } : { taken: false };
  },
});
