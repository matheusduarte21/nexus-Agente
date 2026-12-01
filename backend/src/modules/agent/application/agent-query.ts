import type { CustomerIdentity } from '../../auth';
import type { OrderView } from '../../orders';

import type {
  KnowledgeCitation,
  KnowledgeSearchResponse,
} from '../../knowledge';
import type {
  CancellationOutcome,
  PendingConfirmation,
} from '../../cancellation';
import { NoActionReason } from './no-action-reason';
export const AGENT_QUERY = Symbol('AGENT_QUERY');

export interface AgentContext {
  readonly sessionId: string;
  readonly correlationId: string;
  readonly lastOrderId: string | null;
  readonly history?: readonly ConversationMessage[];
}

export type AgentResult =
  | {
      readonly kind: 'order';
      readonly order: OrderView;
    }
  | {
      readonly kind: 'knowledge';
      readonly knowledge: KnowledgeSearchResponse;
    }
  | {
      readonly kind: 'no_tool' | 'not_found' | 'invalid_tool' | 'unavailable';
    }
  | {
      readonly kind: 'cancellation';
      readonly cancellation: CancellationOutcome;
    }
  | {
      readonly kind: 'no_action';
      readonly reason: NoActionReason;
    }
  | {
      readonly kind: 'conversation';
      readonly operation: ConversationOperation;
    };

export interface AgentReply {
  readonly status:
    | 'answered'
    | 'no_evidence'
    | 'not_found'
    | 'needs_input'
    | 'invalid_tool'
    | 'unavailable'
    | 'confirmation_required'
    | 'cancellation_requested'
    | 'cancellation_rejected'
    | 'cancellation_processing'
    | 'cancellation_expired'
    | 'cancellation_not_eligible'
    | 'cancellation_conflict'
    | 'cancellation_failed';

  readonly answer: string;

  readonly sources: readonly KnowledgeCitation[];

  readonly confirmation?: PendingConfirmation;
}

export interface AgentRun {
  readonly result: AgentResult;
  readonly reply: AgentReply;
}
export interface ConversationMessage {
  readonly role: 'user' | 'assistant';
  readonly content: string;
}
export type ConversationOperation =
  'last_user_message' | 'recall_information' | 'summarize_conversation';
export interface AgentQuery {
  execute(
    customer: CustomerIdentity,
    message: string,
    context?: AgentContext,
  ): Promise<AgentRun>;
}
