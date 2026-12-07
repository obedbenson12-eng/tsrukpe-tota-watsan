import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Return only the authenticated WATSAN customer’s own account, water bills and payment history.',
  inputSchema: z.object({
    meterNumber: z.string().trim().min(1).max(80),
  }),
  outputSchema: z.object({
    customer: z.object({
      fullName: z.string(),
      meterNumber: z.string(),
      location: z.string().optional(),
      phoneNumber: z.string().optional(),
      status: z.string().optional(),
      creditBalance: z.number().optional(),
      createdAt: z.string().optional(),
      activatedAt: z.string().optional(),
    }),
    water_readings: z.array(z.record(z.string(), z.unknown())),
    payments: z.array(z.record(z.string(), z.unknown())),
  }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim().toUpperCase();
    const customers = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });
    if (customers.records.length !== 1) throw new Error('Customer account not found.');

    const customer = customers.records[0];
    // Deliberate meter-number-only access: OTP is required once to activate the account.
    // Only a uniquely matching customer with an activated portal record may access data.
    const activation = await zite.customerPortalActivations.findAll({
      filters: { meterNumber, activated: true },
      limit: 1,
    });
    if (!activation.records.length) throw new Error('This meter has not been activated. Complete one-time phone verification first.');

    const activationRecord = activation.records[0];
    const fullName = String(customer.fullName ?? '');
    const phoneNumber = String(customer.phoneNumber ?? '');
    const [readingsResult, paymentsByMeter, legacyPaymentsByName] = await Promise.all([
      zite.waterReadings.findAll({ filters: { meterNumber }, limit: 200 }),
      zite.payments.findAll({ filters: { meterNumber }, limit: 200 }),
      // Older staff-entered payments may have a blank Meter Number. Retrieve
      // candidates by exact customer name, then require the exact registered
      // phone number before including them in this authenticated account.
      zite.payments.findAll({ filters: { fullName }, limit: 200 }),
    ]);
    const paymentRecords = new Map<string, typeof paymentsByMeter.records[number]>();
    for (const record of paymentsByMeter.records) paymentRecords.set(record.id, record);
    for (const record of legacyPaymentsByName.records) {
      const recordMeter = String(record.meterNumber ?? '').trim();
      const recordPhone = String(record.phoneNumber ?? '').replace(/\D/g, '');
      const customerPhone = phoneNumber.replace(/\D/g, '');
      if (
        recordMeter === meterNumber ||
        (!recordMeter && fullName && String(record.fullName ?? '') === fullName &&
          customerPhone.length >= 8 && recordPhone === customerPhone)
      ) {
        paymentRecords.set(record.id, record);
      }
    }
    const customerPayments = Array.from(paymentRecords.values());

    return {
      customer: {
        fullName,
        meterNumber: String(customer.meterNumber ?? meterNumber),
        location: customer.location ? String(customer.location) : undefined,
        phoneNumber: phoneNumber || undefined,
        status: customer.status ? String(customer.status) : undefined,
        creditBalance: customer.creditBalance == null ? undefined : Number(customer.creditBalance),
        createdAt: (customer as any).createdAt ? new Date((customer as any).createdAt).toISOString() : undefined,
        activatedAt: (activationRecord as any)?.createdAt ? new Date((activationRecord as any).createdAt).toISOString() : undefined,
      },
      water_readings: readingsResult.records.map((record) => ({
        id: record.id,
        readingId: record.readingId == null ? undefined : String(record.readingId),
        customerName: record.customerName,
        meterNumber: record.meterNumber,
        readingMonth: record.readingMonth,
        previousReading: record.previousReading,
        currentReading: record.currentReading,
        unitsConsumed: record.unitsConsumed,
        ratePerUnit: record.ratePerUnit,
        amountDue: record.amountDue,
        amountPaid: record.amountPaid,
        billStatus: record.billStatus,
        notes: record.notes,
      })),
      payments: customerPayments.map((record) => ({
        id: record.id,
        fullName: record.fullName,
        phoneNumber: record.phoneNumber,
        amountPaid: record.amountPaid,
        paymentType: record.paymentType,
        paymentMethod: record.paymentMethod,
        paymentDate: record.paymentDate,
        receiptNumber: record.receiptNumber,
        status: record.status,
        notes: record.notes,
        paymentTimestamp: record.paymentTimestamp,
        meterNumber: record.meterNumber,
        paystackReference: record.paystackReference,
      })),
    };
  },
});
