import { z } from 'zod';
import { createEndpoint, Payments, WaterReadings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Verify a Paystack charge reference and save to DB if successful',
  inputSchema: z.object({
    reference: z.string(),
    customerName: z.string(),
    customerLocation: z.string().optional(),
    phoneNumber: z.string().optional(),
    paymentType: z.string(),
    collectedBy: z.string().optional(),
  }),
  outputSchema: z.object({
    verified: z.boolean(),
    status: z.string(),
    receiptNumber: z.string().optional(),
    amount: z.number().optional(),
    billUpdated: z.boolean().optional(),
    billStatus: z.string().optional(),
    billBalance: z.number().optional(),
    timestamp: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(input.reference)}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.ZITE_PAYSTACK_SECRET_KEY}`,
        },
      }
    );

    const json = await res.json() as {
      status: boolean;
      data?: { status: string; amount: number; paid_at?: string };
    };

    if (!json.status || !json.data) {
      return { verified: false, status: 'unknown' };
    }

    const txStatus = json.data.status;

    if (txStatus !== 'success') {
      return { verified: false, status: txStatus };
    }

    // Payment confirmed — save to DB
    const amountGHS = json.data.amount / 100;
    const timestamp = json.data.paid_at ?? new Date().toISOString();
    const year = new Date().getFullYear();
    const seq = String(Date.now()).slice(-4).padStart(4, '0');
    const receiptNum = `CWSA-${year}-${seq}`;
    const paymentDate = timestamp.split('T')[0];

    await Payments.create({
      record: {
        fullName: input.customerName,
        housePlotNumber: input.customerLocation,
        phoneNumber: input.phoneNumber,
        amountPaid: amountGHS,
        paymentType: input.paymentType,
        paymentMethod: 'Mobile Money',
        paymentDate,
        receiptNumber: receiptNum,
        collectedBy: input.collectedBy ?? 'Paystack',
        status: 'Confirmed',
        notes: `Paystack ref: ${input.reference}`,
        paymentTimestamp: timestamp,
      },
    });

    // Auto-update matching bill
    let billUpdated = false;
    let billStatus: string | undefined;
    let billBalance: number | undefined;

    if (input.paymentType === 'Monthly Water Bill') {
      const { records } = await WaterReadings.findAll({
        filters: { customerName: input.customerName },
        limit: 100,
      });

      const openBills = records.filter(
        (r) => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
      );
      openBills.sort((a, b) =>
        (b.readingMonth ?? '').localeCompare(a.readingMonth ?? '')
      );

      if (openBills.length > 0) {
        const bill = openBills[0];
        const prevPaid = bill.amountPaid ?? 0;
        const totalPaid = prevPaid + amountGHS;
        const amountDue = bill.amountDue ?? 0;
        const balance = Math.max(0, amountDue - totalPaid);
        const newStatus: 'Paid' | 'Partial' | 'Unpaid' =
          totalPaid >= amountDue ? 'Paid' : totalPaid > 0 ? 'Partial' : 'Unpaid';

        await WaterReadings.update({
          id: bill.id,
          record: { amountPaid: totalPaid, billStatus: newStatus },
        });

        billUpdated = true;
        billStatus = newStatus;
        billBalance = balance;
      }
    }

    return {
      verified: true,
      status: 'success',
      receiptNumber: receiptNum,
      amount: amountGHS,
      billUpdated,
      billStatus,
      billBalance,
      timestamp,
    };
  },
});
