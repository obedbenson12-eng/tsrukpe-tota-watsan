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
  description: 'Look up bills for any customer by their meter number — works for customers registered on the admin site',
  inputSchema: z.object({ meterNumber: z.string() }),
  outputSchema: z.object({
    found: z.boolean(),
    customer: customerSchema.nullable(),
    bills: z.array(billSchema),
  }),
  execute: async ({ input }) => {
    // Search all customers by meter number (not restricted to logged-in user)
    // This allows customers registered on the admin site to be found here
    const result = await Customers.findAll({
      filters: { meterNumber: input.meterNumber.trim() },
      limit: 1,
    });

    const customer = result.records[0];

    if (!customer) {
      return { found: false, customer: null, bills: [] };
    }

    const billIds = customer.bills
      ? (Array.isArray(customer.bills) ? customer.bills : [customer.bills])
      : [];

    let bills: typeof billSchema._type[] = [];
    if (billIds.length > 0) {
      const billsResult = await Bills.findAll({ filters: { id: { in: billIds } }, limit: 100 });
      bills = billsResult.records.map(b => ({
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
        fullName: customer.fullName || `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'Customer',
        meterNumber: customer.meterNumber,
        zone: customer.zone,
        address: customer.address,
      },
      bills,
    };
  },
});
