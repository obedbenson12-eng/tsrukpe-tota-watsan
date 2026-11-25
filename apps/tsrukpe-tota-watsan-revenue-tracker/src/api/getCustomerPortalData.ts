import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export default createEndpoint({
  description: 'Return only the authenticated WATSAN customer’s own account, water bills and payment history.',
  inputSchema: z.object({
    meterNumber: z.string().trim().min(1).max(80),
    sessionToken: z.string().regex(/^[a-f0-9]{64}$/i),
  }),
  outputSchema: z.object({
    customer: z.object({
      fullName: z.string(),
      meterNumber: z.string(),
      location: z.string().optional(),
      phoneNumber: z.string().optional(),
      status: z.string().optional(),
      creditBalance: z.number().optional(),
    }),
    water_readings: z.array(z.record(z.string(), z.unknown())),
    payments: z.array(z.record(z.string(), z.unknown())),
  }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim();
    const customers = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });
    if (customers.records.length !== 1) throw new Error('Customer account not found.');

    const customer = customers.records[0];
    const tokenHash = await hashSessionToken(input.sessionToken);
    const sessions = await zite.smsVerificationCodes.findAll({
      filters: { meterNumber, verified: true },
      limit: 100,
    });
    const session = sessions.records.find((record) =>
      record.code === tokenHash &&
      record.expiresAt &&
      new Date(record.expiresAt).getTime() > Date.now()
    );
    if (!session) throw new Error('Your session has expired. Please verify your meter number again.');

    const fullName = String(customer.fullName ?? '');
    const phoneNumber = String(customer.phoneNumber ?? '');
    const [readingsResult, matchingCustomers, paymentsResult] = await Promise.all([
      zite.waterReadings.findAll({ filters: { meterNumber }, limit: 200 }),
      zite.customers.findAll({ filters: { fullName, phoneNumber }, limit: 2 }),
      zite.payments.findAll({ filters: { fullName, phoneNumber }, limit: 200 }),
    ]);
    // Historical Payments records have no meter-number field. Only return them
    // when this name + phone pair uniquely identifies one registered customer.
    const safePayments = matchingCustomers.records.length === 1 ? paymentsResult.records : [];

    return {
      customer: {
        fullName,
        meterNumber: String(customer.meterNumber ?? meterNumber),
        location: customer.location ? String(customer.location) : undefined,
        phoneNumber: phoneNumber || undefined,
        status: customer.status ? String(customer.status) : undefined,
        creditBalance: customer.creditBalance == null ? undefined : Number(customer.creditBalance),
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
      payments: safePayments.map((record) => ({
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
      })),
    };
  },
});
