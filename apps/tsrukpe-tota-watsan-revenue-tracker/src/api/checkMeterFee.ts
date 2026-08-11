import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Check if a meter fee bill already exists for a customer in a given month',
  inputSchema: z.object({
    customerName: z.string(),
    readingMonth: z.string(),
  }),
  outputSchema: z.object({
    alreadyCharged: z.boolean(),
  }),
  execute: async ({ input }) => {
    const { records } = await zite.waterReadings.findAll({
      filters: {
        customerName: input.customerName,
        readingMonth: input.readingMonth,
      },
      limit: 50,
    });

    const alreadyCharged = records.some(
      (r) => r.notes && r.notes.toLowerCase().includes('meter fee')
    );

    return { alreadyCharged };
  },
});
