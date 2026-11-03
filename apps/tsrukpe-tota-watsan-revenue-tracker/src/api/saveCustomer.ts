import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

function generateMeterNumber(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MT-${year}-${rand}`;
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

    const meterNumber = input.meterNumber?.trim() || generateMeterNumber();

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
        `For enquiries call +233593238218. Thank you, WATSAN.`;

      const result = await sendSms(input.phoneNumber.trim(), smsMessage);
      smsSent = result.sent;
      smsError = result.error;
    }

    return { success: true, id: created.id, meterNumber, smsSent, smsError };
  },
});
