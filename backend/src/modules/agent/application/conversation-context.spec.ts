import {
  getPreviousUserMessage,
  limitConversationHistory,
} from './conversation-context';

describe('conversation context', () => {
  it('returns the previous user message and ignores the current message', () => {
    const history = [
      { role: 'user' as const, content: 'Meu nome é Ana' },
      { role: 'assistant' as const, content: 'Prazer, Ana' },
      { role: 'user' as const, content: 'Qual é meu nome?' },
    ];

    expect(getPreviousUserMessage(history, 'Qual é meu nome?')?.content).toBe(
      'Meu nome é Ana',
    );
  });

  it('preserves recent messages when limiting context', () => {
    const history = [
      { role: 'user' as const, content: 'A'.repeat(4000) },
      { role: 'assistant' as const, content: 'B'.repeat(4000) },
      { role: 'user' as const, content: 'recent' },
    ];

    const limited = limitConversationHistory(history);

    expect(limited.at(-1)?.content).toBe('recent');
    expect(
      limited.reduce((total, item) => total + item.content.length, 0),
    ).toBeLessThanOrEqual(8000);
  });

  it('returns no previous user message for empty history', () => {
    expect(getPreviousUserMessage([], 'Qual é meu nome?')).toBeUndefined();
  });
});
