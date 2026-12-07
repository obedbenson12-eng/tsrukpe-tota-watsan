import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

async function meterTaken(meter: string, excludeId?: string): Promise<boolean> {
  const res = await zite.sql({
    query: `SELECT id FROM "customers" WHERE UPPER(TRIM("meterNumber")) = UPPER(TRIM($1)) LIMIT 5`,
    params: [meter],
  } as any);
  return (res.rows as { id: string }[]).some((r) => r.id !== excludeId);
}

async function generateMeterNumber(): Promise<string> {
  const year = new Date().getFullYear();
  for (let i = 0; i < 50; i++) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const candidate = `MT-${year}-${rand}`;
    if (!(await meterTaken(candidate))) return candidate;
  }
  throw new Error('Could not generate a unique meter number. Please enter one manually.');
}

export default createEndpoint({
  description: 'Add or update a customer',
  inputSchema: z.object({
    id: z.string().optional(),
    fullName: z.string(),
    location: z.string().optional(),
    phoneNumber: z.string().optional(),
    email: z.string().optional(),
    connectionType: z.string().optional(),
    status: z.string().optional(),
    meterNumber: z.string().optional(),
    dateRegistered: z.string().optional(),
    notes: z.string().optional(),
    postalAddress: z.string().optional(),
    houseNumber: z.string().optional(),
    areaCode: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    id: z.string(),
    meterNumber: z.string().optional(),
    smsSent: z.boolean().optional(),
    smsError: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const areaCode = input.areaCode?.trim();
    if (areaCode) {
      const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, '').toUpperCase();
      const res = await zite.sql({
        query: `SELECT id, "fullName", "areaCode" FROM "customers" WHERE UPPER(REGEXP_REPLACE(COALESCE("areaCode",''), '\\s+', '', 'g')) = $1 LIMIT 10`,
        params: [norm(areaCode)],
      });
      const rows = res.rows as { id: string; fullName: string; areaCode: string }[];
      const self = input.id ? rows.find((r) => r.id === input.id) : undefined;
      // On edit, only block if the area code is being changed to one that's taken
      const unchanged = self && norm(self.areaCode) === norm(areaCode);
      const other = rows.find((r) => r.id !== input.id);
      if (other && !unchanged) {
        throw new Error(`Area code ${areaCode} is already registered to ${other.fullName}. Please use a different area code.`);
      }
    }

    const manualMeter = input.meterNumber?.trim();
    if (manualMeter && (await meterTaken(manualMeter, input.id))) {
      throw new Error(`Meter number ${manualMeter} is already assigned to another customer. Please use a different one.`);
    }

    if (input.id) {
      const updated = await zite.customers.update({
        id: input.id,
        record: {
          fullName: input.fullName,
          location: input.location,
          phoneNumber: input.phoneNumber,
          email: input.email,
          connectionType: input.connectionType,
          status: input.status,
          meterNumber: input.meterNumber,
          dateRegistered: input.dateRegistered,
          notes: input.notes,
          postalAddress: input.postalAddress,
          houseNumber: input.houseNumber,
          areaCode: input.areaCode,
        },
      });
      return { success: true, id: updated.id };
    }

    const meterNumber = manualMeter || (await generateMeterNumber());

    const created = await zite.customers.create({
      record: {
        fullName: input.fullName,
        location: input.location,
        phoneNumber: input.phoneNumber,
        email: input.email,
        connectionType: input.connectionType,
        status: input.status ?? 'Active',
        meterNumber,
        dateRegistered: input.dateRegistered ?? new Date().toISOString().split('T')[0],
        notes: input.notes,
        postalAddress: input.postalAddress,
        houseNumber: input.houseNumber,
        areaCode: input.areaCode,
      },
    });

    // Send welcome SMS to newly registered customer
    let smsSent = false;
    let smsError: string | undefined;

    if (input.phoneNumber && input.phoneNumber.trim().length >= 9) {
      const smsMessage =
        `Welcome ${input.fullName}! You are now registered with Tsrukpe-Tota WATSAN. ` +
        `Meter: ${meterNumber}. ` +
        `For enquiries call +233591189163. Thank you, WATSAN.`;

      const result = await sendSms(input.phoneNumber.trim(), smsMessage);
      smsSent = result.sent;
      smsError = result.error;
    }

    return { success: true, id: created.id, meterNumber, smsSent, smsError };
  },
});
