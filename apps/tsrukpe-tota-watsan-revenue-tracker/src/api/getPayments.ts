import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get all payment records',
  inputSchema: z.object({
    offset: z.number().optional(),
    limit: z.number().optional(),
  }),
  outputSchema: z.object({
    payments: z.array(z.object({
      id: z.string(),
      fullName: z.string().nullable().optional(),
      housePlotNumber: z.string().nullable().optional(),
      phoneNumber: z.string().nullable().optional(),
      amountPaid: z.number().nullable().optional(),
      paymentType: z.string().nullable().optional(),
      paymentMethod: z.string().nullable().optional(),
      paymentDate: z.string().nullable().optional(),
      receiptNumber: z.string().nullable().optional(),
      status: z.string().nullable().optional(),
      collectedBy: z.string().nullable().optional(),
      notes: z.string().nullable().optional(),
      paymentTimestamp: z.string().nullable().optional(),
    })),
    hasMore: z.boolean(),
  }),
  execute: async ({ input }) => {
    const result = await zite.payments.findAll({
      offset: input.offset ?? 0,
      limit: input.limit ?? 200,
    });
    return {
      payments: result.records.map((r) => ({
        id: r.id,
        fullName: r.fullName ?? undefined,
        housePlotNumber: r.housePlotNumber ?? undefined,
        phoneNumber: r.phoneNumber ?? undefined,
        amountPaid: r.amountPaid ?? undefined,
        paymentType: r.paymentType ?? undefined,
        paymentMethod: r.paymentMethod ?? undefined,
        paymentDate: r.paymentDate ?? undefined,
        receiptNumber: r.receiptNumber ?? undefined,
        status: r.status ?? undefined,
        collectedBy: r.collectedBy ?? undefined,
        notes: r.notes ?? undefined,
        paymentTimestamp: r.paymentTimestamp ?? undefined,
      })),
      hasMore: result.hasMore,
    };
  },
});
