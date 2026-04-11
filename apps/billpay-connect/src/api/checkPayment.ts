import { z } from 'zod';
import { createEndpoint, Payments, WaterReadings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Verify a Paystack payment and update records on success',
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
      // Update payment record status
      const paymentRecord = await Payments.findOne({ filters: { receiptNumber: input.reference } });
      if (paymentRecord) {
        await Payments.update({ id: paymentRecord.id, record: { status: 'Confirmed' } });
      }

      // Update water reading
      const reading = await WaterReadings.findOne({ id: input.billId });
      if (reading) {
        const totalPaid = (reading.amountPaid || 0) + input.amountPaid;
        const amountDue = reading.amountDue || 0;
        const newStatus = totalPaid >= amountDue ? 'Paid' : 'Partial';
        await WaterReadings.update({
          id: input.billId,
          record: { billStatus: newStatus, amountPaid: totalPaid },
        });
      }

      return { status: 'success' as const, message: 'Payment successful!' };
    }

    if (txnStatus === 'failed') {
      const paymentRecord = await Payments.findOne({ filters: { receiptNumber: input.reference } });
      if (paymentRecord) {
        await Payments.update({ id: paymentRecord.id, record: { status: 'Pending' } });
      }
      return { status: 'failed' as const, message: 'Payment failed. Please try again.' };
    }

    return { status: 'pending' as const, message: 'Awaiting approval on your phone...' };
  },
});
