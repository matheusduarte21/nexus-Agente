import { KnowledgeEvidence } from '../../../knowledge';
import { ConversationMessage } from '../../application/agent-query';
import {
  AgentModel,
  ToolSelection,
} from '../../application/ports/agent-model.port';

export class MockAgentModel implements AgentModel {
  public selectTool(
    message: string,
    _history: readonly ConversationMessage[],
    _signal?: AbortSignal,
    lastOrderId?: string,
  ): Promise<ToolSelection> {
    const normalized = message
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .trim();

    const orderMatch = normalized.match(
      /\b(?:pedido|order)\s*#?\s*(\d{1,64})\b/,
    );

    const explicitOrderId = orderMatch?.[1];

    const referencesPreviousOrder =
      /\b(dele|desse pedido|esse pedido|deste pedido|the order|it)\b/.test(
        normalized,
      );

    const orderId =
      explicitOrderId ?? (referencesPreviousOrder ? lastOrderId : undefined);

    const wantsCancellation =
      /\b(cancelar|cancele|cancel)\b/.test(normalized) &&
      !/\b(nao|not|never)\b/.test(normalized);

    if (wantsCancellation) {
      if (!orderId) {
        return Promise.resolve({
          kind: 'none',
        });
      }

      return Promise.resolve({
        kind: 'call',
        name: 'request_cancellation',
        args: { orderId },
      });
    }

    if (orderId) {
      return Promise.resolve({
        kind: 'call',
        name: 'get_order',
        args: { orderId },
      });
    }

    if (
      /^(oi|ola|hello|hi|bom dia|boa tarde|boa noite)[!. ]*$/.test(normalized)
    ) {
      return Promise.resolve({
        kind: 'none',
      });
    }

    return Promise.resolve({
      kind: 'call',
      name: 'search_knowledge',
      args: {
        query: message,
      },
    });
  }

  public generateKnowledgeAnswer(
    _message: string,
    evidence: readonly KnowledgeEvidence[],
  ): Promise<unknown> {
    const first = evidence[0];

    if (!first) {
      return Promise.resolve({
        status: 'insufficient_evidence',
        answer: '',
        citationIds: [],
      });
    }

    return Promise.resolve({
      status: 'answered',

      answer: `Trecho recuperado da base de conhecimento:\n\n${first.content}`,

      citationIds: [first.citation.chunkId],
    });
  }

  public generateConversationAnswer(
    message: string,
    history: readonly ConversationMessage[],
    _signal?: AbortSignal,
  ): Promise<unknown> {
    const normalized = message
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .trim();

    const asksLastQuestion =
      /\b(ultima pergunta|pergunta anterior|o que eu perguntei|last question|what did i ask)\b/.test(
        normalized,
      );

    if (asksLastQuestion) {
      const previousQuestion = [...history]
        .reverse()
        .find((item) => item.role === 'user');

      if (previousQuestion) {
        return Promise.resolve({
          status: 'answered',
          answer: `Sua última mensagem foi: "${previousQuestion.content}"`,
        });
      }
    }

    return Promise.resolve({
      status: 'insufficient_context',
      answer:
        'Não encontrei informações suficientes no histórico desta conversa.',
    });
  }
}
