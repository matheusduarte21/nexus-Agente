export const NO_ACTION_REASONS = [
  'greeting',
  'missing_order_id',
  'missing_cancellation_order_id',
  'access_denied',
  'out_of_scope',
  'security_refusal',
  'clarification_required',
] as const;

export type NoActionReason = (typeof NO_ACTION_REASONS)[number];
