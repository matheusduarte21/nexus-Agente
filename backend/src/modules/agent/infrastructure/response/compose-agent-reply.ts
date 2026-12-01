import type {
  AgentReply,
  AgentResult,
  ConversationMessage,
} from '../../application/agent-query';

import type { AgentModel } from '../../application/ports/agent-model.port';

import { cancellationReply } from '../../application/cancellation-reply';

import { knowledgeAnswerSchema } from '../llm/knowledge-answer.schema';
import {
  NO_EVIDENCE_REPLY,
  staticReply,
  UNAVAILABLE_REPLY,
} from '../const/compose-const.reply';
import { NO_ACTION_REPLIES } from '../const/no-action.reply';
import { conversationAnswerSchema } from '../llm/conversation-answer.schema';
import {
  getPreviousUserMessage,
  limitConversationHistory,
} from '../../application/conversation-context';

const orderStatuses = new Map([
  ['delayed', 'atrasado'],
  ['shipped', 'enviado'],
  ['delivered', 'entregue'],
  ['processing', 'em processamento'],
  ['cancelled', 'cancelado'],
]);

export async function composeAgentReply(
  model: AgentModel,
  message: string,
  result: AgentResult,
  signal?: AbortSignal,
  history: readonly ConversationMessage[] = [],
): Promise<AgentReply> {
  switch (result.kind) {
    case 'order': {
      const order = result.order;

      const status = orderStatuses.get(order.status) ?? 'não reconhecido';

      const delivery = order.estimatedDelivery ?? 'Não informada';

      return {
        status: 'answered',

        answer: [
          `Pedido: ${order.id}`,
          `Status: ${status}`,
          `Previsão de entrega: ${delivery}`,
          `Valor total informado: ${order.total.toLocaleString('pt-BR')}`,
          `Elegível para solicitar cancelamento: ${order.canCancel ? 'Sim' : 'Não'}`,
        ].join('\n'),

        sources: [],
      };
    }

    case 'no_action':
      return {
        status: 'needs_input',
        answer: NO_ACTION_REPLIES[result.reason],
        sources: [],
      };

    case 'cancellation':
      return cancellationReply(result.cancellation);

    case 'knowledge': {
      if (result.knowledge.status === 'unavailable') {
        return UNAVAILABLE_REPLY;
      }

      if (result.knowledge.status === 'no_evidence') {
        return NO_EVIDENCE_REPLY;
      }

      const evidence = result.knowledge.evidence;

      if (evidence.length === 0) {
        return NO_EVIDENCE_REPLY;
      }

      try {
        const draft = await model.generateKnowledgeAnswer(
          message,
          evidence,
          history,
          signal,
        );

        const parsed = knowledgeAnswerSchema.safeParse(draft);

        if (!parsed.success || parsed.data.status !== 'answered') {
          return NO_EVIDENCE_REPLY;
        }

        const answer = parsed.data.answer.trim();

        const citationIds = parsed.data.citationIds;

        if (
          !answer ||
          answer.length > 4000 ||
          citationIds.length === 0 ||
          citationIds.length > 5
        ) {
          return NO_EVIDENCE_REPLY;
        }

        const citations = new Map<string, AgentReply['sources'][number]>(
          evidence.map((item) => [item.citation.chunkId, item.citation]),
        );

        const sources: AgentReply['sources'][number][] = [];

        for (const id of new Set(citationIds)) {
          const citation = citations.get(id);

          if (!citation) {
            return NO_EVIDENCE_REPLY;
          }

          sources.push(citation);
        }

        return {
          status: 'answered',
          answer,
          sources,
        };
      } catch {
        return UNAVAILABLE_REPLY;
      }
    }

    case 'conversation': {
      const limitedHistory = limitConversationHistory(history, message);

      if (result.operation === 'last_user_message') {
        const previousQuestion = getPreviousUserMessage(
          limitedHistory,
          message,
        );

        if (!previousQuestion) {
          return {
            status: 'no_evidence',
            answer:
              'Ainda não existe uma mensagem anterior do usuário nesta conversa.',
            sources: [],
          };
        }

        return {
          status: 'answered',
          answer: previousQuestion.content,
          sources: [],
        };
      }

      if (limitedHistory.length === 0) {
        return {
          status: 'no_evidence',
          answer: 'Ainda não existem mensagens anteriores nesta conversa.',
          sources: [],
        };
      }

      try {
        const draft = await model.generateConversationAnswer(
          message,
          limitedHistory,
          result.operation,
          signal,
        );

        const parsed = conversationAnswerSchema.safeParse(draft);

        if (!parsed.success) {
          return UNAVAILABLE_REPLY;
        }

        if (parsed.data.status === 'insufficient_context') {
          return {
            status: 'no_evidence',
            answer:
              'Não encontrei informações suficientes no histórico desta conversa.',
            sources: [],
          };
        }

        return {
          status: 'answered',
          answer: parsed.data.answer.trim(),
          sources: [],
        };
      } catch {
        return UNAVAILABLE_REPLY;
      }
    }

    case 'not_found':
      return staticReply('not_found');

    case 'no_tool':
      return staticReply('needs_input');

    case 'invalid_tool':
      return staticReply('invalid_tool');

    case 'unavailable':
      return UNAVAILABLE_REPLY;
  }
}
