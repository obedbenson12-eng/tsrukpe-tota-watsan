import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Initialize a Paystack transaction and return the hosted payment page URL',
  inputSchema: z.object({
    billId: z.string(),
    amount: z.number().min(1),
    customerName: z.string().optional(),
    mobileNumber: z.string().optional(),
  }),
  outputSchema: z.object({
    reference: z.string(),
    authorizationUrl: z.string(),
    message: z.string(),
  }),
  execute: async ({ input }) => {
    const reading = await zite.waterReadings.findOne({ id: input.billId });
    if (!reading) throw new ZiteError({ code: 'NOT_FOUND', message: 'Water reading not found' });

    const reference = `WATSAN-${Date.now()}-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const customerEmail = 'billing@tsrukpetotawatsan.com';
    const callbackUrl = `${process.env.ZITE_APP_URL}/payment-callback`;

    const paystackRes = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.ZITE_PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: customerEmail,
        amount: Math.round(input.amount * 100),
        currency: 'GHS',
        reference,
        callback_url: callbackUrl,
        channels: ['mobile_money'],
        metadata: {
          bill_id: input.billId,
          customer_name: reading.customerName || input.customerName || 'Customer',
          meter_number: reading.meterNumber || 'N/A',
        },
      }),
    });

    const paystackData = await paystackRes.json();

    if (!paystackData.status) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: paystackData.message || 'Payment initiation failed' });
    }

    const customerName = reading.customerName || input.customerName || 'Customer';

    await zite.payments.create({
      record: {
        fullName: customerName,
        phoneNumber: input.mobileNumber || '',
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
      authorizationUrl: paystackData.data.authorization_url,
      message: 'Redirecting to Paystack payment page...',
    };
  },
});
