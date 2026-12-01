'use client';

import {
    useEffect,
    useRef,
    useState,
} from 'react';

import type {
    FormEvent,
} from 'react';

import type {
    ChatMessage as Message,
    ChatRequest,
    ConfirmationDecision,
    CustomerIdentity,
    PendingConfirmation,
} from '@/types/chat';

import {
    sendChat,
    streamChat,
} from '@/services/chat.service';

import { getErrorMessage } from '@/services/api-error';
import { ChatHeader } from './chat-header';
import { ChatInput } from './chat-input';
import { ChatMessageList } from './chat-message-list';
import { Sidebar } from './sidebar';

interface ChatInterfaceProps {
    token: string;
    customer: CustomerIdentity;
    onLogout: () => void;
}

export function ChatInterface({
    token,
    customer,
    onLogout,
}: ChatInterfaceProps) {
    const [sessionId, setSessionId] = useState(
        () => crypto.randomUUID(),
    );

    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [progress, setProgress] = useState('');
    const [partialAnswer, setPartialAnswer] = useState('');
    const [error, setError] = useState('');
    const [useStreaming, setUseStreaming] = useState(true);
    const [pending, setPending] =
        useState<PendingConfirmation | null>(null);

    const activeRequest = useRef<AbortController | null>(null);
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: 'smooth',
        });
    }, [messages, partialAnswer, progress, pending]);

    useEffect(() => {
        return () => {
            activeRequest.current?.abort();
        };
    }, []);

    function newConversation() {
        if (activeRequest.current || pending) {
            return;
        }

        setSessionId(crypto.randomUUID());
        setMessages([]);
        setInput('');
        setError('');
        setProgress('');
        setPartialAnswer('');
        setPending(null);
    }

    async function sendMessage(
        text: string,
        confirmation?: ConfirmationDecision,
    ) {
        const message = text.trim();

        if (
            !message ||
            message.length > 4000 ||
            activeRequest.current ||
            (pending && !confirmation)
        ) {
            return;
        }

        const controller = new AbortController();
        activeRequest.current = controller;

        setLoading(true);
        setError('');
        setPartialAnswer('');
        setProgress('Enviando mensagem...');
        setInput('');
        setMessages((previous) => [
            ...previous,
            {
                id: crypto.randomUUID(),
                role: 'user',
                content: message,
            },
        ]);

        const request: ChatRequest = {
            sessionId,
            message,
            ...(confirmation ? { confirmation } : {}),
        };

        try {
            const response = useStreaming
                ? await streamChat(
                    token,
                    request,
                    controller.signal,
                    (update) => {
                        if (update.kind === 'progress') {
                            setProgress(update.label);
                        }

                        if (update.kind === 'delta') {
                            setPartialAnswer(
                                (previous) => previous + update.text,
                            );
                        }
                    },
                )
                : await sendChat(
                    token,
                    request,
                    controller.signal,
                );

            setMessages((previous) => [
                ...previous,
                {
                    id: crypto.randomUUID(),
                    role: 'assistant',
                    content: response.answer,
                    sources: response.sources,
                },
            ]);

            setPending(response.confirmation ?? null);
        } catch (error: unknown) {
            const description = controller.signal.aborted
                ? 'Recebimento interrompido. Uma operação já enviada pode continuar no servidor.'
                : getErrorMessage(error);

            setError(
                confirmation
                    ? `${description} Não inicie outro cancelamento sem verificar o resultado.`
                    : description,
            );
        } finally {
            activeRequest.current = null;
            setLoading(false);
            setProgress('');
            setPartialAnswer('');
        }
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        void sendMessage(input);
    }

    function decideCancellation(
        decision: 'confirm' | 'reject',
    ) {
        if (!pending || activeRequest.current) {
            return;
        }

        void sendMessage(
            decision === 'confirm'
                ? `Confirmo a solicitação de cancelamento do pedido ${pending.orderId}.`
                : `Não desejo cancelar o pedido ${pending.orderId}.`,
            {
                requestId: pending.requestId,
                decision,
            },
        );
    }

    return (
        <div className="flex h-dvh overflow-hidden bg-[#09090b]">
            <Sidebar
                customer={customer}
                disabled={loading}
                hasPendingConfirmation={!!pending}
                useStreaming={useStreaming}
                onNewConversation={newConversation}
                onSendMessage={(message) => void sendMessage(message)}
                onLogout={onLogout}
                onStreamingChange={setUseStreaming}
            />

            <main className="flex min-w-0 flex-1 flex-col">
                <ChatHeader
                    sessionId={sessionId}
                    disabled={loading}
                    hasPendingConfirmation={!!pending}
                    onNewConversation={newConversation}
                    onLogout={onLogout}
                />

                <ChatMessageList
                    messages={messages}
                    loading={loading}
                    partialAnswer={partialAnswer}
                    progress={progress}
                    pending={pending}
                    error={error}
                    bottomRef={bottomRef}
                    onSendMessage={(message) => void sendMessage(message)}
                    onCancellationDecision={decideCancellation}
                />

                <ChatInput
                    input={input}
                    loading={loading}
                    hasPendingConfirmation={!!pending}
                    onInputChange={setInput}
                    onSubmit={handleSubmit}
                    onAbort={() => activeRequest.current?.abort()}
                />
            </main>
        </div>
    );
}
