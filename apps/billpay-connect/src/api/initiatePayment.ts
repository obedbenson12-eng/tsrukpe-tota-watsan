import { z } from 'zod';
import { createEndpoint, WaterReadings, Payments, Customers, ZiteError } from 'zite-integrations-backend-sdk';

const PROVIDER_MAP: Record<string, string> = {
  mtn: 'mtn',
  vodafone: 'vod',
  airtel: 'atl',
};

const METHOD_LABELS: Record<string, string> = {
  mtn: 'Mobile Money',
  vodafone: 'Mobile Money',
  airtel: 'Mobile Money',
};

export default createEndpoint({
  authenticated: true,
  description: 'Initiate a Paystack Mobile Money charge for a water reading bill',
  inputSchema: z.object({
    billId: z.string(),
    amount: z.number().min(1),
    mobileNetwork: z.enum(['mtn', 'vodafone', 'airtel']),
    mobileNumber: z.string(),
  }),
  outputSchema: z.object({
    reference: z.string(),
    status: z.string(),
    message: z.string(),
  }),
  execute: async ({ input, context }) => {
    const reading = await WaterReadings.findOne({ id: input.billId });
    if (!reading) throw new ZiteError({ code: 'NOT_FOUND', message: 'Water reading not found' });

    const reference = `WATSAN-${Date.now()}-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;

    const paystackRes = await fetch('https://api.paystack.co/charge', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.ZITE_PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: context.user.email,
        amount: Math.round(input.amount * 100),
        currency: 'GHS',
        reference,
        mobile_money: {
          phone: input.mobileNumber.replace(/\s/g, ''),
          provider: PROVIDER_MAP[input.mobileNetwork],
        },
      }),
    });

    const paystackData = await paystackRes.json();

    if (!paystackData.status) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: paystackData.message || 'Payment initiation failed' });
    }

    // Get customer name for payment record
    const customerName = reading.customerName || context.user.firstName || 'Customer';

    await Payments.create({
      record: {
        fullName: customerName,
        phoneNumber: input.mobileNumber,
        amountPaid: input.amount,
        paymentType: 'Monthly Water Bill',
        paymentMethod: 'Mobile Money',
        paymentDate: new Date().toISOString().split('T')[0],
        receiptNumber: reference,
        status: 'Pending',
        paymentTimestamp: new Date().toISOString(),
        notes: `Meter: ${reading.meterNumber || 'N/A'} | Reading ID: ${reading.readingId || reading.id}`,
      },
    });

    return {
      reference,
      status: paystackData.data?.status || 'pending',
      message: 'Please approve the payment prompt on your phone.',
    };
  },
});
