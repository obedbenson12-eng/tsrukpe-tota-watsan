import { z } from 'zod';
import { createEndpoint, Customers } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Delete a customer',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input }) => {
    await Customers.delete({ id: input.id });
    return { success: true };
  },
});
