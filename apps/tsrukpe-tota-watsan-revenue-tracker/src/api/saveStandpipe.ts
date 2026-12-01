import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Adds or updates a community standpipe (no registration fee)',
  inputSchema: z.object({
    id: z.string().optional(),
    fullName: z.string().min(1),
    phoneNumber: z.string().optional(),
    location: z.string().optional(),
    meterNumber: z.string().optional(),
    areaCode: z.string().optional(),
    status: z.string().optional(),
    notes: z.string().optional(),
  }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input }) => {
    const record = {
      fullName: input.fullName.trim(),
      phoneNumber: input.phoneNumber || null,
      location: input.location || null,
      meterNumber: input.meterNumber || null,
      areaCode: input.areaCode || null,
      status: input.status || 'Active',
      notes: input.notes || null,
      connectionType: 'Standpipe',
    };
    if (input.id) {
      await zite.customers.update({ id: input.id, record });
      return { id: input.id };
    }
    const created = await zite.customers.create({
      record: { ...record, dateRegistered: new Date().toISOString().slice(0, 10) },
    });
    return { id: created.id };
  },
});
