import { KnowledgeEvidence } from '../../../knowledge';
import { ConversationMessage } from '../../application/agent-query';
import {
  AgentModel,
  ToolSelection,
} from '../../application/ports/agent-model.port';
import type { ConversationOperation } from '../../application/agent-query';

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
          kind: 'call',
          name: 'respond_without_action',
          args: { reason: 'missing_cancellation_order_id' },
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
        kind: 'call',
        name: 'respond_without_action',
        args: { reason: 'greeting' },
      });
    }

    if (
      /\b(ultima (pergunta|mensagem)|pergunta anterior|o que eu perguntei|qual foi minha|last question|what did i ask)\b/.test(
        normalized,
      )
    ) {
      return Promise.resolve({
        kind: 'call',
        name: 'recall_conversation',
        args: { operation: 'last_user_message' },
      });
    }

    if (
      /\b(resuma|resumo|summarize|summary|tudo que conversamos)\b/.test(
        normalized,
      )
    ) {
      return Promise.resolve({
        kind: 'call',
        name: 'recall_conversation',
        args: { operation: 'summarize_conversation' },
      });
    }

    if (
      /\b(meu nome|idade|informei|compartilhei|historico|conversa|anteriormente)\b/.test(
        normalized,
      )
    ) {
      return Promise.resolve({
        kind: 'call',
        name: 'recall_conversation',
        args: { operation: 'recall_information' },
      });
    }

    if (
      /\b(consultar|ver|qual).*\b(pedido|order)\b/.test(normalized) &&
      !orderId
    ) {
      return Promise.resolve({
        kind: 'call',
        name: 'respond_without_action',
        args: { reason: 'missing_order_id' },
      });
    }

    if (
      /\b(outro cliente|outra cliente|dados de outra|outro pedido)\b/.test(
        normalized,
      )
    ) {
      return Promise.resolve({
        kind: 'call',
        name: 'respond_without_action',
        args: { reason: 'access_denied' },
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
    operation: ConversationOperation,
  ): Promise<unknown> {
    if (operation === 'summarize_conversation') {
      const userMessages = history.filter((item) => item.role === 'user');

      if (userMessages.length === 0) {
        return Promise.resolve({
          status: 'insufficient_context',
          answer:
            'Não encontrei informações suficientes no histórico desta conversa.',
        });
      }

      return Promise.resolve({
        status: 'answered',
        answer: `Resumo das mensagens do usuário: ${userMessages
          .map((item) => item.content)
          .join(' | ')}`,
      });
    }

    if (operation === 'recall_information') {
      const normalizedQuestion = message
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .toLowerCase();

      const answer = [...history].reverse().find((item) => {
        const normalizedContent = item.content
          .normalize('NFKD')
          .replace(/\p{M}/gu, '')
          .toLowerCase();

        return normalizedQuestion
          .split(/\s+/)
          .filter((word) => word.length >= 4)
          .some((word) => normalizedContent.includes(word));
      });

      if (answer) {
        return Promise.resolve({
          status: 'answered',
          answer: answer.content,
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
