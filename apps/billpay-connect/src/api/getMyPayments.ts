import { z } from 'zod';
import { createEndpoint, Payments, Customers } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Get payment history for the logged-in customer',
  inputSchema: z.object({}),
  outputSchema: z.object({
    payments: z.array(z.object({
      id: z.string(),
      fullName: z.string().optional(),
      amountPaid: z.number().optional().nullable(),
      paymentMethod: z.string().optional(),
      paymentDate: z.string().optional().nullable(),
      receiptNumber: z.string().optional(),
      status: z.string().optional(),
      notes: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    // Look up customer to get their name, then find payments by name
    const customer = await Customers.findOne({ id: context.user.id });
    if (!customer?.fullName) return { payments: [] };

    const result = await Payments.findAll({
      filters: { fullName: customer.fullName },
      limit: 100,
    });

    return {
      payments: result.records.map(p => ({
        id: p.id,
        fullName: p.fullName,
        amountPaid: p.amountPaid,
        paymentMethod: p.paymentMethod,
        paymentDate: p.paymentDate,
        receiptNumber: p.receiptNumber,
        status: p.status,
        notes: p.notes,
      })),
    };
  },
});
