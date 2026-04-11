import { z } from 'zod';
import { createEndpoint, Bills, Payments, ZiteError } from 'zite-integrations-backend-sdk';

const PROVIDER_MAP: Record<string, string> = {
  mtn: 'mtn',
  vodafone: 'vod',
  airtel: 'atl',
};

const NETWORK_LABELS: Record<string, string> = {
  mtn: 'MTN Mobile Money',
  vodafone: 'Vodafone Cash',
  airtel: 'AirtelTigo Money',
};

export default createEndpoint({
  authenticated: true,
  description: 'Initiate a Paystack Mobile Money charge for a bill',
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
    const bill = await Bills.findOne({ id: input.billId });
    if (!bill) throw new ZiteError({ code: 'NOT_FOUND', message: 'Bill not found' });

    const billCustomerIds = bill.customer
      ? (Array.isArray(bill.customer) ? bill.customer : [bill.customer])
      : [];
    if (!billCustomerIds.includes(context.user.id)) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This bill does not belong to your account' });
    }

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

    await Payments.create({
      record: {
        transactionId: reference,
        bill: input.billId,
        customer: context.user.id,
        amountPaidGhs: input.amount,
        mobileNetwork: NETWORK_LABELS[input.mobileNetwork] as 'MTN Mobile Money' | 'Vodafone Cash' | 'AirtelTigo Money',
        mobileNumber: input.mobileNumber,
        paymentDate: new Date().toISOString(),
        status: 'Pending',
      },
    });

    return {
      reference,
      status: paystackData.data?.status || 'pending',
      message: 'Please approve the payment prompt on your phone.',
    };
  },
});
