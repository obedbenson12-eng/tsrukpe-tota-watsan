import { z } from 'zod';
import { createEndpoint, Bills, Customers, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Get a single bill by ID — must belong to the logged-in customer',
  inputSchema: z.object({ billId: z.string() }),
  outputSchema: z.object({
    bill: z.object({
      id: z.string(),
      billReference: z.string().optional(),
      billingPeriod: z.string().optional(),
      consumptionM: z.number().optional().nullable(),
      serviceChargeGhs: z.number().optional().nullable(),
      arrearsGhs: z.number().optional().nullable(),
      totalDueGhs: z.number().optional().nullable(),
      dueDate: z.string().optional().nullable(),
      status: z.string().optional(),
    }).nullable(),
    customer: z.object({
      id: z.string(),
      accountNumber: z.string().optional(),
      fullName: z.string().optional(),
      meterNumber: z.string().optional(),
      zone: z.string().optional(),
      address: z.string().optional(),
    }).nullable(),
  }),
  execute: async ({ input, context }) => {
    const bill = await Bills.findOne({ id: input.billId });
    if (!bill) return { bill: null, customer: null };

    const billCustomerIds = bill.customer
      ? (Array.isArray(bill.customer) ? bill.customer : [bill.customer])
      : [];

    if (!billCustomerIds.includes(context.user.id)) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This bill does not belong to your account' });
    }

    const customer = await Customers.findOne({ id: context.user.id });

    return {
      bill: {
        id: bill.id,
        billReference: bill.billReference,
        billingPeriod: bill.billingPeriod,
        consumptionM: bill.consumptionM,
        serviceChargeGhs: bill.serviceChargeGhs,
        arrearsGhs: bill.arrearsGhs,
        totalDueGhs: bill.totalDueGhs,
        dueDate: bill.dueDate,
        status: bill.status,
      },
      customer: customer ? {
        id: customer.id,
        accountNumber: customer.accountNumber,
        fullName: customer.fullName || `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'Account Holder',
        meterNumber: customer.meterNumber,
        zone: customer.zone,
        address: customer.address,
      } : null,
    };
  },
});
