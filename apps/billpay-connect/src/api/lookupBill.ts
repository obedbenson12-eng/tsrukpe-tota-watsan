import { z } from 'zod';
import { createEndpoint, Customers, Bills } from 'zite-integrations-backend-sdk';

const billSchema = z.object({
  id: z.string(),
  billReference: z.string().optional(),
  billingPeriod: z.string().optional(),
  consumptionM: z.number().optional().nullable(),
  serviceChargeGhs: z.number().optional().nullable(),
  arrearsGhs: z.number().optional().nullable(),
  totalDueGhs: z.number().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  status: z.string().optional(),
});

const customerSchema = z.object({
  id: z.string(),
  accountNumber: z.string().optional(),
  fullName: z.string().optional(),
  meterNumber: z.string().optional(),
  zone: z.string().optional(),
  address: z.string().optional(),
});

export default createEndpoint({
  authenticated: true,
  description: 'Look up bills for the logged-in customer by their account number',
  inputSchema: z.object({ accountNumber: z.string() }),
  outputSchema: z.object({
    found: z.boolean(),
    customer: customerSchema.nullable(),
    bills: z.array(billSchema),
  }),
  execute: async ({ input, context }) => {
    const customer = await Customers.findOne({ id: context.user.id });

    if (!customer || customer.accountNumber !== input.accountNumber.trim()) {
      return { found: false, customer: null, bills: [] };
    }

    const billIds = customer.bills
      ? (Array.isArray(customer.bills) ? customer.bills : [customer.bills])
      : [];

    let bills: typeof billSchema._type[] = [];
    if (billIds.length > 0) {
      const result = await Bills.findAll({ filters: { id: { in: billIds } }, limit: 100 });
      bills = result.records.map(b => ({
        id: b.id,
        billReference: b.billReference,
        billingPeriod: b.billingPeriod,
        consumptionM: b.consumptionM,
        serviceChargeGhs: b.serviceChargeGhs,
        arrearsGhs: b.arrearsGhs,
        totalDueGhs: b.totalDueGhs,
        dueDate: b.dueDate,
        status: b.status,
      }));
    }

    return {
      found: true,
      customer: {
        id: customer.id,
        accountNumber: customer.accountNumber,
        fullName: customer.fullName || `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'Account Holder',
        meterNumber: customer.meterNumber,
        zone: customer.zone,
        address: customer.address,
      },
      bills,
    };
  },
});
