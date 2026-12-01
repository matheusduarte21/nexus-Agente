import type { ConversationMessage } from './agent-query';

export const HISTORY_MESSAGE_LIMIT = 20;
export const HISTORY_CHARACTER_LIMIT = 8000;

export function limitConversationHistory(
  history: readonly ConversationMessage[],
  currentMessage?: string,
): ConversationMessage[] {
  let normalized = history.map((item) => ({
    role: item.role,
    content: item.content,
  }));

  if (currentMessage?.trim()) {
    const last = normalized.at(-1);

    if (
      last?.role === 'user' &&
      last.content.trim() === currentMessage.trim()
    ) {
      normalized = normalized.slice(0, -1);
    }
  }

  normalized = normalized.slice(-HISTORY_MESSAGE_LIMIT);

  const retained: ConversationMessage[] = [];
  let characterCount = 0;

  for (const item of [...normalized].reverse()) {
    if (characterCount + item.content.length > HISTORY_CHARACTER_LIMIT) {
      break;
    }

    retained.unshift(item);
    characterCount += item.content.length;
  }

  return retained;
}

export function getPreviousUserMessage(
  history: readonly ConversationMessage[],
  currentMessage?: string,
): ConversationMessage | undefined {
  const limited = limitConversationHistory(history, currentMessage);

  return [...limited].reverse().find((item) => item.role === 'user');
}
