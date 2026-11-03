import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

export default createEndpoint({
  description: 'Send holiday greeting SMS to all active customers (Christmas or Easter)',
  inputSchema: z.object({
    holiday: z.enum(['Christmas', 'Easter', 'New Month']),
  }),
  outputSchema: z.object({
    totalCustomers: z.number(),
    smsSent: z.number(),
    smsFailed: z.number(),
    errors: z.array(z.string()),
  }),
  execute: async ({ input }) => {
    // Fetch all customers with phone numbers
    const { records } = await zite.customers.findAll({ limit: 2000 });

    const withPhone = records.filter(
      (c) => c.phoneNumber && c.phoneNumber.trim().length >= 9
    );

    let smsSent = 0;
    let smsFailed = 0;
    const errors: string[] = [];

    const year = new Date().getFullYear();
    const month = new Date().toLocaleString('en-GB', { month: 'long', timeZone: 'Africa/Accra' });

    for (const customer of withPhone) {
      const name = customer.fullName ?? 'Valued Customer';
      let message: string;

      if (input.holiday === 'Christmas') {
        message =
          `Merry Christmas ${name}! Tsrukpe-Tota WATSAN Committee wishes you and your family a blessed Christmas and a prosperous New Year ${year + 1}. ` +
          `For enquiries call +233593238218. Thank you for being our valued customer!`;
      } else if (input.holiday === 'New Month') {
        message =
          `Happy New Month, ${name}! Tsrukpe-Tota WATSAN wishes you a blessed and prosperous ${month}. ` +
          `Thank you for being our valued customer. Enquiries: 0593238218`;
      } else {
        message =
          `Happy Easter ${name}! Tsrukpe-Tota WATSAN Committee wishes you and your family a blessed Easter celebration. ` +
          `For enquiries call +233593238218. Thank you for being our valued customer!`;
      }

      const result = await sendSms(customer.phoneNumber!.trim(), message);
      if (result.sent) {
        smsSent++;
      } else {
        smsFailed++;
        if (errors.length < 5) errors.push(`${name}: ${result.error}`);
      }
    }

    return { totalCustomers: withPhone.length, smsSent, smsFailed, errors };
  },
});
