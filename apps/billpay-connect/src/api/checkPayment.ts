import { z } from 'zod';
import { createEndpoint, Payments, Bills } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Verify a Paystack payment and update bill/payment records on success',
  inputSchema: z.object({
    reference: z.string(),
    billId: z.string(),
    amountPaid: z.number(),
  }),
  outputSchema: z.object({
    status: z.enum(['success', 'failed', 'pending']),
    message: z.string(),
  }),
  execute: async ({ input }) => {
    const paystackRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(input.reference)}`,
      { headers: { Authorization: `Bearer ${process.env.ZITE_PAYSTACK_SECRET_KEY}` } },
    );

    const paystackData = await paystackRes.json();
    const txnStatus = paystackData.data?.status;

    if (txnStatus === 'success') {
  
  
      const paymentRecord = await Payments.findOne({ filters: { transactionId: input.reference } });
      if (paymentRecord) {
        await Payments.update({ id: paymentRecord.id, record: { status: 'Success' } });
      }

      const bill = await Bills.findOne({ id: input.billId });
      if (bill) {
        const remaining = (bill.totalDueGhs || 0) - input.amountPaid;
        const newStatus = remaining <= 0 ? 'Paid' : 'Partial';
        await Bills.update({
          id: input.billId,
          record: { status: newStatus, arrearsGhs: Math.max(0, remaining) },
        });
      }

      return { status: 'success' as const, message: 'Payment successful!' };
    }

    if (txnStatus === 'failed') {
      const paymentRecord = await Payments.findOne({ filters: { transactionId: input.reference } });
      if (paymentRecord) {
        await Payments.update({ id: paymentRecord.id, record: { status: 'Failed' } });
      }
      return { status: 'failed' as const, message: 'Payment failed. Please try again.' };
    }

    return { status: 'pending' as const, message: 'Awaiting approval on your phone...' };
  },
});
