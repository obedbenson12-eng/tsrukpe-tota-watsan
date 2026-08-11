import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Verify a Paystack payment by reference and update records on success',
  inputSchema: z.object({
    reference: z.string(),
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
      const paymentRecord = await zite.payments.findOne({ filters: { receiptNumber: input.reference } });
      if (paymentRecord) {
        await zite.payments.update({ id: paymentRecord.id, record: { status: 'Confirmed' } });

        // Try to update the water reading bill status
        const billId = paystackData.data?.metadata?.bill_id;
        if (billId) {
          const reading = await zite.waterReadings.findOne({ id: billId });
          if (reading) {
            const totalPaid = (reading.amountPaid || 0) + (paymentRecord.amountPaid || 0);
            const amountDue = reading.amountDue || 0;
            const newStatus = totalPaid >= amountDue ? 'Paid' : 'Partial';
            await zite.waterReadings.update({
              id: billId,
              record: { billStatus: newStatus, amountPaid: totalPaid },
            });
          }
        }
      }

      return { status: 'success' as const, message: 'Payment successful!' };
    }

    if (txnStatus === 'failed') {
      const paymentRecord = await zite.payments.findOne({ filters: { receiptNumber: input.reference } });
      if (paymentRecord) {
        await zite.payments.update({ id: paymentRecord.id, record: { status: 'Pending' } });
      }
      return { status: 'failed' as const, message: 'Payment failed. Please try again.' };
    }

    return { status: 'pending' as const, message: 'Payment is still being processed.' };
  },
});
