import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get all customers',
  inputSchema: z.object({ search: z.string().optional() }),
  outputSchema: z.object({
    customers: z.array(z.object({
      id: z.string(),
      fullName: z.string().optional(),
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
      creditBalance: z.number().optional(),
    })),
  }),
  execute: async () => {
    const { rows } = await zite.sql({
      query: `
        SELECT id, "fullName", "location", "phoneNumber", "email",
               "connectionType", "status", "meterNumber", "dateRegistered",
               "notes", "postalAddress", "houseNumber", "areaCode", "creditBalance"
        FROM "Customers"
        ORDER BY created_at DESC
        LIMIT 500
      `,
    });
    return {
      customers: rows.map((r: any) => ({
        id: String(r.id),
        fullName: r.fullName ?? undefined,
        location: r.location ?? undefined,
        phoneNumber: r.phoneNumber ?? undefined,
        email: r.email ?? undefined,
        connectionType: r.connectionType ?? undefined,
        status: r.status ?? undefined,
        meterNumber: r.meterNumber ?? undefined,
        dateRegistered: r.dateRegistered ? String(r.dateRegistered) : undefined,
        notes: r.notes ?? undefined,
        postalAddress: r.postalAddress ?? undefined,
        houseNumber: r.houseNumber ?? undefined,
        areaCode: r.areaCode ?? undefined,
        creditBalance: Number(r.creditBalance ?? 0),
      })),
    };
  },
});
