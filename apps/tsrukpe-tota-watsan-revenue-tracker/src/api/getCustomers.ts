import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get all customers',
  inputSchema: z.object({ search: z.string().optional() }),
  outputSchema: z.object({
    customers: z.array(z.object({
      id: z.string(),
      fullName: z.string().optional(),
      location: z.string().optional(),
      phoneNumber: z.string().optional(),
      email: z.string().optional(),
      connectionType: z.string().optional(),
      status: z.string().optional(),
      meterNumber: z.string().optional(),
      dateRegistered: z.string().optional(),
      notes: z.string().optional(),
      postalAddress: z.string().optional(),
      houseNumber: z.string().optional(),
      areaCode: z.string().optional(),
      creditBalance: z.number().optional(),
    })),
  }),
  execute: async () => {
    const result = await zite.customers.findAll({ limit: 500 });
    return {
      customers: result.records.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        location: r.location,
        phoneNumber: r.phoneNumber,
        email: r.email,
        connectionType: r.connectionType,
        status: r.status,
        meterNumber: r.meterNumber,
        dateRegistered: r.dateRegistered,
        notes: r.notes,
        postalAddress: r.postalAddress,
        houseNumber: r.houseNumber,
        areaCode: r.areaCode,
        creditBalance: r.creditBalance ?? 0,
      })),
    };
  },
});
