import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Creates or updates an app version',
  inputSchema: z.object({
    id: z.string().optional(),
    versionNumber: z.string(),
    releaseDate: z.string(),
    title: z.string(),
    changes: z.string(),
  }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input }) => {
    const versionNumber = input.versionNumber.trim();
    const title = input.title.trim();
    if (!versionNumber || !title || !input.releaseDate) {
      throw new Error('Version number, date and title are required.');
    }
    const { records } = await zite.appVersions.findAll({ filters: { versionNumber }, limit: 5 });
    if (records.some((r) => r.id !== input.id)) {
      throw new Error(`Version ${versionNumber} already exists.`);
    }
    const record = { versionNumber, releaseDate: input.releaseDate, title, changes: input.changes.trim() };
    if (input.id) {
      await zite.appVersions.update({ id: input.id, record });
      return { id: input.id };
    }
    const created = await zite.appVersions.create({ record });
    return { id: created.id };
  },
});
