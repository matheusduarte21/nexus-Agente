'use client';

import type {
    RefObject,
} from 'react';

import type {
    ChatMessage as Message,
    PendingConfirmation,
} from '@/types/chat';

import { ChatMessage } from './chat-message';
import { ChatSuggestions } from './chat-suggestions';
import { LoadingIndicator } from './loading-indicator';
import { CancellationCard } from './cancellation-card';

interface ChatMessageListProps {
    messages: Message[];
    loading: boolean;
    partialAnswer: string;
    progress: string;
    pending: PendingConfirmation | null;
    error: string;
    bottomRef: RefObject<HTMLDivElement | null>;
    onSendMessage: (message: string) => void;
    onCancellationDecision: (decision: 'confirm' | 'reject') => void;
}

export function ChatMessageList({
    messages,
    loading,
    partialAnswer,
    progress,
    pending,
    error,
    bottomRef,
    onSendMessage,
    onCancellationDecision,
}: ChatMessageListProps) {
    return (
        <section className="flex-1 overflow-y-auto px-4 py-6 sm:px-7 sm:py-8">
            <div className="mx-auto max-w-3xl space-y-6">
                {messages.length === 0 && (
                    <ChatSuggestions
                        disabled={loading}
                        onSelect={onSendMessage}
                    />
                )}

                {messages.map((message) => (
                    <ChatMessage
                        key={message.id}
                        message={message}
                    />
                ))}

                {loading && (
                    <LoadingIndicator
                        partialAnswer={partialAnswer}
                        progress={progress}
                    />
                )}

                {pending && (
                    <CancellationCard
                        confirmation={pending}
                        disabled={loading}
                        onDecision={onCancellationDecision}
                    />
                )}

                {error && (
                    <div
                        role="alert"
                        className="rounded-xl border border-red-500/20 bg-red-500/[0.07] p-4 text-sm text-red-300"
                    >
                        {error}
                    </div>
                )}

                <div ref={bottomRef} />
            </div>
        </section>
    );
}
