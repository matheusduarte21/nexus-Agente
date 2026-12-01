import type { OrderQuery } from '../../../orders';
import type { KnowledgeQuery } from '../../../knowledge';
import type { CustomerIdentity } from '../../../auth';
import type { CancellationWorkflow } from '../../../cancellation';

import type { AgentContext, AgentResult } from '../../application/agent-query';

import type { ToolSelection } from '../../application/ports/agent-model.port';

import {
  getOrderSchema,
  respondWithoutActionSchema,
  searchKnowledgeSchema,
  recallConversationSchema,
} from './tool-definitions';
export class AgentTools {
  constructor(
    private readonly orderQuery: OrderQuery,
    private readonly knowledgeQuery: KnowledgeQuery,
    private readonly cancellation?: CancellationWorkflow,
  ) {}

  public async execute(
    selection: ToolSelection,
    customer: CustomerIdentity,
    context?: AgentContext,
  ): Promise<AgentResult> {
    if (selection.kind === 'none') {
      return { kind: 'no_tool' };
    }

    if (selection.kind !== 'call') {
      return { kind: 'invalid_tool' };
    }

    try {
      switch (selection.name) {
        case 'recall_conversation': {
          const args = recallConversationSchema.safeParse(selection.args);

          if (!args.success || !context) {
            return { kind: 'invalid_tool' };
          }

          return {
            kind: 'conversation',
            operation: args.data.operation,
          };
        }
        case 'get_order': {
          const args = getOrderSchema.safeParse(selection.args);

          if (!args.success) {
            return { kind: 'invalid_tool' };
          }

          const order = await this.orderQuery.execute(
            customer,
            args.data.orderId,
          );

          if (!order) {
            return { kind: 'not_found' };
          }

          return {
            kind: 'order',
            order,
          };
        }

        case 'respond_without_action': {
          const args = respondWithoutActionSchema.safeParse(selection.args);

          if (!args.success) {
            return { kind: 'invalid_tool' };
          }

          return {
            kind: 'no_action',
            reason: args.data.reason,
          };
        }

        case 'search_knowledge': {
          const args = searchKnowledgeSchema.safeParse(selection.args);

          if (!args.success) {
            return { kind: 'invalid_tool' };
          }

          const knowledge = await this.knowledgeQuery.execute(args.data.query);

          if (knowledge.status === 'unavailable') {
            return { kind: 'unavailable' };
          }

          return {
            kind: 'knowledge',
            knowledge,
          };
        }
        case 'request_cancellation': {
          const args = getOrderSchema.safeParse(selection.args);

          if (!args.success || !context || !this.cancellation) {
            return { kind: 'invalid_tool' };
          }

          const cancellation = await this.cancellation.prepare(
            {
              customer,
              sessionId: context.sessionId,
              correlationId: context.correlationId,
            },
            args.data.orderId,
          );

          return {
            kind: 'cancellation',
            cancellation,
          };
        }
        default:
          return { kind: 'invalid_tool' };
      }
    } catch {
      return { kind: 'unavailable' };
    }
  }
}
