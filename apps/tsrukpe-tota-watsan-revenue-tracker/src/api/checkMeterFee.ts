import { z } from 'zod';
import { createEndpoint, WaterReadings } from 'zite-integrations-backend-sdk';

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
    const { records } = await WaterReadings.findAll({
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
