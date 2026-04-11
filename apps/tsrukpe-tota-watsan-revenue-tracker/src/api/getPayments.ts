import { z } from 'zod';
import { createEndpoint, Payments } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get all payment records',
  inputSchema: z.object({
    offset: z.number().optional(),
    limit: z.number().optional(),
  }),
  outputSchema: z.object({
    payments: z.array(z.object({
      id: z.string(),
      fullName: z.string().optional(),
      housePlotNumber: z.string().optional(),
      phoneNumber: z.string().optional(),
      amountPaid: z.number().optional(),
      paymentType: z.string().optional(),
      paymentMethod: z.string().optional(),
      paymentDate: z.string().optional(),
      receiptNumber: z.string().optional(),
      status: z.string().optional(),
      collectedBy: z.string().optional(),
      notes: z.string().optional(),
      paymentTimestamp: z.string().optional(),
    })),
    hasMore: z.boolean(),
  }),
  execute: async ({ input }) => {
    const result = await Payments.findAll({
      offset: input.offset ?? 0,
      limit: input.limit ?? 200,
    });
    return {
      payments: result.records.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        housePlotNumber: r.housePlotNumber,
        phoneNumber: r.phoneNumber,
        amountPaid: r.amountPaid,
        paymentType: r.paymentType,
        paymentMethod: r.paymentMethod,
        paymentDate: r.paymentDate,
        receiptNumber: r.receiptNumber,
        status: r.status,
        collectedBy: r.collectedBy,
        notes: r.notes,
        paymentTimestamp: r.paymentTimestamp,
      })),
      hasMore: result.hasMore,
    };
  },
});
