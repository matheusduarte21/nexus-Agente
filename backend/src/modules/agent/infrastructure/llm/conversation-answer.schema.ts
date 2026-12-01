import { z } from 'zod';

export const conversationAnswerSchema = z
    .object({
        status: z.enum([
            'answered',
            'insufficient_context',
        ]),

        answer: z.string().trim().min(1).max(4000),
    })
    .strict();