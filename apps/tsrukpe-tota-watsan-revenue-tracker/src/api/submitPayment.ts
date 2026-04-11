import { z } from 'zod';
import { createEndpoint, Payments } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Submit a new payment record',
  inputSchema: z.object({
    fullName: z.string(),
    housePlotNumber: z.string().optional(),
    phoneNumber: z.string().optional(),
    amountPaid: z.number(),
    paymentType: z.string(),
    paymentMethod: z.string(),
    paymentDate: z.string(),
    collectedBy: z.string().optional(),
    notes: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    id: z.string(),
    receiptNumber: z.string(),
  }),
  execute: async ({ input }) => {
    const year = new Date().getFullYear();
    const seq = String(Date.now()).slice(-4).padStart(4, '0');
    const receiptNum = `CWSA-${year}-${seq}`;
    const record = await Payments.create({
      record: {
        fullName: input.fullName,
        housePlotNumber: input.housePlotNumber,
        phoneNumber: input.phoneNumber,
        amountPaid: input.amountPaid,
        paymentType: input.paymentType,
        paymentMethod: input.paymentMethod,
        paymentDate: input.paymentDate,
        receiptNumber: receiptNum,
        collectedBy: input.collectedBy,
        status: 'Confirmed',
        notes: input.notes,
      },
    });
    return { success: true, id: record.id, receiptNumber: receiptNum };
  },
});
