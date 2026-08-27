import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get all bill sheets (readings) for a customer by name, with customer details',
  inputSchema: z.object({ customerName: z.string() }),
  outputSchema: z.object({
    found: z.boolean(),
    customer: z.object({
      fullName: z.string().optional(),
      meterNumber: z.string().optional(),
      location: z.string().optional(),
      phoneNumber: z.string().optional(),
      status: z.string().optional(),
    }).optional(),
    bills: z.array(z.object({
      id: z.string(),
      readingId: z.string().optional(),
      readingMonth: z.string().optional(),
      previousReading: z.number().optional(),
      currentReading: z.number().optional(),
      unitsConsumed: z.number().optional(),
      amountDue: z.number().optional(),
      amountPaid: z.number().optional(),
      billStatus: z.string().optional(),
      recordedBy: z.string().optional(),
      notes: z.string().optional(),
      isOldDebt: z.boolean().optional(),
    })),
    oldDebtTotal: z.number(),
    creditPayments: z.array(z.object({
      id: z.string(),
      amountPaid: z.number(),
      paymentDate: z.string().optional(),
      receiptNumber: z.string().optional(),
      notes: z.string().optional(),
    })),
  }),
  execute: async ({ input }) => {
    const [custResult, readingsResult, creditResult] = await Promise.all([
      zite.customers.findOne({ filters: { fullName: input.customerName } }),
      zite.waterReadings.findAll({
        filters: { customerName: input.customerName },
        limit: 200,
      }),
      zite.payments.findAll({
        filters: { fullName: input.customerName, paymentType: 'Credit Applied' },
        limit: 100,
      }),
    ]);

    if (!custResult && readingsResult.records.length === 0) {
      return { found: false, bills: [], oldDebtTotal: 0, creditPayments: [] };
    }

    // Sort newest first
    const bills = readingsResult.records
      .sort((a, b) => {
        if (!a.readingMonth) return 1;
        if (!b.readingMonth) return -1;
        return b.readingMonth.localeCompare(a.readingMonth);
      })
      .map((r) => {
        const isOldDebt = (r.notes ?? '').includes('Old debt from manual records');
        return {
          id: r.id,
          readingId: typeof r.readingId === 'string' ? r.readingId : String(r.readingId ?? ''),
          readingMonth: r.readingMonth,
          previousReading: r.previousReading,
          currentReading: r.currentReading,
          unitsConsumed: r.unitsConsumed,
          amountDue: r.amountDue,
          amountPaid: r.amountPaid,
          billStatus: r.billStatus,
          recordedBy: r.recordedBy,
          notes: r.notes,
          isOldDebt,
        };
      });

    // Calculate outstanding old debt
    const oldDebtTotal = bills
      .filter(b => b.isOldDebt && b.billStatus !== 'Paid')
      .reduce((s, b) => s + Math.max(0, (b.amountDue ?? 0) - (b.amountPaid ?? 0)), 0);

    const creditPayments = creditResult.records
      .sort((a, b) => (b.paymentDate ?? '').localeCompare(a.paymentDate ?? ''))
      .map(p => ({
        id: p.id,
        amountPaid: p.amountPaid ?? 0,
        paymentDate: p.paymentDate,
        receiptNumber: p.receiptNumber,
        notes: p.notes,
      }));

    return {
      found: true,
      oldDebtTotal,
      creditPayments,
      customer: custResult
        ? {
            fullName: custResult.fullName,
            meterNumber: custResult.meterNumber,
            location: custResult.location,
            phoneNumber: custResult.phoneNumber,
            status: custResult.status,
          }
        : undefined,
      bills,
    };
  },
});
