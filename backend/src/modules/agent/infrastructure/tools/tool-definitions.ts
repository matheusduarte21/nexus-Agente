import { z } from 'zod';

export const getOrderSchema = z
  .object({
    orderId: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9_-]+$/),
  })
  .strict();

export const searchKnowledgeSchema = z
  .object({
    query: z.string().trim().min(1).max(2000),
  })
  .strict();

export const noActionReasonSchema = z.enum([
  'greeting',
  'missing_order_id',
  'missing_cancellation_order_id',
  'access_denied',
  'out_of_scope',
  'security_refusal',
  'clarification_required',
]);

export type NoActionReason = z.infer<typeof noActionReasonSchema>;

export const respondWithoutActionSchema = z
  .object({
    reason: noActionReasonSchema,
  })
  .strict();

export const recallConversationSchema = z
  .object({
    operation: z.enum([
      'last_user_message',
      'recall_information',
      'summarize_conversation',
    ]),
  })
  .strict();

export const TOOL_DEFINITIONS = [
  {
    type: 'function' as const,

    function: {
      name: 'recall_conversation',

      description:
        'Recall information exclusively from the authenticated customer current session conversation history.',

      strict: true,

      parameters: {
        type: 'object',

        properties: {
          operation: {
            type: 'string',

            enum: [
              'last_user_message',
              'recall_information',
              'summarize_conversation',
            ],
          },
        },

        required: ['operation'],

        additionalProperties: false,
      },
    },
  },
  {
    type: 'function' as const,

    function: {
      name: 'get_order',

      description: 'Retrieve an order belonging to the authenticated customer.',

      strict: true,

      parameters: {
        type: 'object',

        properties: {
          orderId: {
            type: 'string',
            description: 'Order identifier provided by the customer.',
          },
        },

        required: ['orderId'],

        additionalProperties: false,
      },
    },
  },

  {
    type: 'function' as const,

    function: {
      name: 'respond_without_action',

      description:
        'Select a safe conversational response when no business operation should be executed.',

      strict: true,

      parameters: {
        type: 'object',

        properties: {
          reason: {
            type: 'string',

            enum: [
              'greeting',
              'missing_order_id',
              'missing_cancellation_order_id',
              'access_denied',
              'out_of_scope',
              'security_refusal',
              'clarification_required',
            ],
          },
        },

        required: ['reason'],

        additionalProperties: false,
      },
    },
  },

  {
    type: 'function' as const,

    function: {
      name: 'request_cancellation',

      description:
        'Prepare a cancellation request for an order. Requires separate explicit customer confirmation before any external action.',

      strict: true,

      parameters: {
        type: 'object',

        properties: {
          orderId: {
            type: 'string',
            description: 'Order identifier to be cancelled.',
          },
        },

        required: ['orderId'],

        additionalProperties: false,
      },
    },
  },

  {
    type: 'function' as const,

    function: {
      name: 'search_knowledge',

      description:
        'Search approved corporate documents about delivery, returns and cancellation policies.',

      strict: true,

      parameters: {
        type: 'object',

        properties: {
          query: {
            type: 'string',
            description: 'Search query about corporate policies.',
          },
        },

        required: ['query'],

        additionalProperties: false,
      },
    },
  },
];
