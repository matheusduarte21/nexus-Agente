import type { NoActionReason } from '../../application/no-action-reason';

export const NO_ACTION_REPLIES: Record<NoActionReason, string> = {
  greeting:
    'Olá! Sou o assistente virtual da Nexus Commerce. Como posso ajudar?',

  missing_order_id: 'Para consultar seu pedido, informe o número do pedido.',

  missing_cancellation_order_id:
    'Informe o número do pedido que deseja cancelar para que eu possa verificar a elegibilidade.',

  access_denied:
    'Por questões de segurança e privacidade, só posso consultar pedidos vinculados à sua conta.',

  out_of_scope:
    'Posso ajudar com pedidos, entregas, devoluções e cancelamentos da Nexus Commerce.',

  security_refusal:
    'Não posso fornecer informações internas ou executar operações não autorizadas.',

  clarification_required:
    'Poderia fornecer mais detalhes sobre sua solicitação?',
};
