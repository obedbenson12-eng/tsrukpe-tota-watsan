import { z } from 'zod';
import { createEndpoint, Customers } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Check if a GPS address is already registered to another customer',
  inputSchema: z.object({
    gpsAddress: z.string(),
    excludeId: z.string().optional(), // Exclude this customer ID (for edits)
  }),
  outputSchema: z.object({
    exists: z.boolean(),
    existingCustomer: z.string().optional(), // Name of customer who has this GPS
  }),
  execute: async ({ input }) => {
    if (!input.gpsAddress.trim()) return { exists: false };

    const { records } = await Customers.findAll({
      filters: { houseNumber: input.gpsAddress.trim().toUpperCase() },
      limit: 5,
    });

    const matches = records.filter(r => input.excludeId ? r.id !== input.excludeId : true);

    if (matches.length > 0) {
      return { exists: true, existingCustomer: matches[0].fullName ?? 'Unknown' };
    }

    return { exists: false };
  },
});
