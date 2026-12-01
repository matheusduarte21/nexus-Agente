import { Annotation } from '@langchain/langgraph';

import type {
  AgentReply,
  AgentResult,
  ConversationMessage,
} from '../../application/agent-query';

import type {
  ToolSelection,
} from '../../application/ports/agent-model.port';

export const AgentState = Annotation.Root({
  message: Annotation<string>(),

  history: Annotation<readonly ConversationMessage[]>(),

  selection: Annotation<ToolSelection>(),

  result: Annotation<AgentResult>(),

  reply: Annotation<AgentReply>(),
});

export type AgentGraphState = typeof AgentState.State;