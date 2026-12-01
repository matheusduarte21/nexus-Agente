import type { KnowledgeEvidence } from '../../../knowledge';

import type {
  ConversationMessage,
  ConversationOperation,
} from '../agent-query';

export const AGENT_MODEL = Symbol('AGENT_MODEL');

export type ToolSelection =
  | {
      readonly kind: 'call';
      readonly name: string;
      readonly args: unknown;
    }
  | {
      readonly kind: 'none' | 'invalid';
    };

export interface AgentModel {
  selectTool(
    message: string,
    history: readonly ConversationMessage[],
    signal?: AbortSignal,
    lastOrderId?: string,
  ): Promise<ToolSelection>;

  generateKnowledgeAnswer(
    message: string,
    evidence: readonly KnowledgeEvidence[],
    history: readonly ConversationMessage[],
    signal?: AbortSignal,
  ): Promise<unknown>;

  generateConversationAnswer(
    message: string,
    history: readonly ConversationMessage[],
    operation: ConversationOperation,
    signal?: AbortSignal,
  ): Promise<unknown>;
}
