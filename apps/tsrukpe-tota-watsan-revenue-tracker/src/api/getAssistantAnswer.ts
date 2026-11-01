import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';

export default createEndpoint({
  description: 'Gets the AI helper answer for a question',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ answer: z.string().nullable() }),
  execute: async ({ input }) => {
    const rec = await zite.assistantQuestions.findOne({ id: input.id });
    return { answer: rec?.answer || null };
  },
});
