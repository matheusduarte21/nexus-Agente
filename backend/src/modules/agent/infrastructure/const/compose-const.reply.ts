import { AgentReply } from "../..";

export const UNAVAILABLE_REPLY: AgentReply = {
  status: 'unavailable',
  answer:
    'Não consegui consultar as informações neste momento. Tente novamente mais tarde.',
  sources: [],
};

export const NO_EVIDENCE_REPLY: AgentReply = {
  status: 'no_evidence',
  answer:
    'Não encontrei informações suficientes na base de conhecimento para responder à sua pergunta.',
  sources: [],
};

const MESSAGES = {
    unavailable:
        'Não consegui consultar as informações neste momento. Tente novamente mais tarde.',
    not_found:
        'Não localizei esse pedido entre os recursos disponíveis para sua conta. Verifique o número informado.',
    needs_input:
        'Olá! Posso ajudar com pedidos, entregas e políticas de devolução ou cancelamento. Como posso ajudar?',
    invalid_tool:
        'Não consegui interpretar sua solicitação. Por favor, reformule a pergunta.',
} as const satisfies Partial<Record<AgentReply['status'], string>>;

export function staticReply(
    status: keyof typeof MESSAGES,
): AgentReply {
    return {
        status,
        answer: MESSAGES[status],
        sources: [],
    };
}