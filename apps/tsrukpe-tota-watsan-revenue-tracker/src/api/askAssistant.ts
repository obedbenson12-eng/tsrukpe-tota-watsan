import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { APP_GUIDE } from '../utils/appGuide';

export default createEndpoint({
  description: 'Sends a question to the AI helper',
  inputSchema: z.object({
    question: z.string().min(1).max(1000),
    history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })).max(10),
  }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input }) => {
    const conversation = input.history
      .map((m) => `${m.role === 'user' ? 'Staff' : 'Helper'}: ${m.content.slice(0, 800)}`)
      .join('\n') || '(none)';
    const { id } = await zite.assistantQuestions.create({
      record: { question: input.question, appGuide: APP_GUIDE, conversation },
    });
    return { id };
  },
});
