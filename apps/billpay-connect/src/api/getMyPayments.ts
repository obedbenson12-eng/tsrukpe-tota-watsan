import { z } from 'zod';
import { createEndpoint, Payments, Customers } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Get payment history for the logged-in customer',
  inputSchema: z.object({}),
  outputSchema: z.object({
    payments: z.array(z.object({
      id: z.string(),
      transactionId: z.string().optional(),
      amountPaidGhs: z.number().optional().nullable(),
      mobileNetwork: z.string().optional(),
      mobileNumber: z.string().optional(),
      paymentDate: z.string().optional().nullable(),
      status: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    const customer = await Customers.findOne({ id: context.user.id });
    const paymentIds = customer?.payments
      ? (Array.isArray(customer.payments) ? customer.payments : [customer.payments])
      : [];

    if (paymentIds.length === 0) return { payments: [] };

    const result = await Payments.findAll({ filters: { id: { in: paymentIds } }, limit: 100 });

    return {
      payments: result.records.map(p => ({
        id: p.id,
        transactionId: p.transactionId,
        amountPaidGhs: p.amountPaidGhs,
        mobileNetwork: p.mobileNetwork,
        mobileNumber: p.mobileNumber,
        paymentDate: p.paymentDate,
        status: p.status,
      })),
    };
  },
});
