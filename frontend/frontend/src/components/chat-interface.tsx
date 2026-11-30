
'use client';

import {
    useEffect,
    useRef,
    useState,
} from 'react';

import type { FormEvent } from 'react';

import {
    Bot,
    Send,
    Plus,
    LogOut,
    ShieldCheck,
    Package,
    Truck,
    BookOpen,
    LoaderCircle,
    Square,
    AlertTriangle,
    Radio,
} from 'lucide-react';

import {
    sendChat,
    streamChat,
    getErrorMessage,
} from '@/lib/api';

import type {
    ChatMessage as Message,
    CustomerIdentity,
    ChatRequest,
    PendingConfirmation,
    ConfirmationDecision,
} from '@/lib/chat.types';

import { ChatMessage } from './chat-message';

interface ChatInterfaceProps {
    token: string;
    customer: CustomerIdentity;
    onLogout: () => void;
}

const suggestions = [
    {
        icon: Package,
        title: 'Consultar pedido',
        message: 'Qual o status do pedido 12345?',
    },
    {
        icon: Truck,
        title: 'Entregas',
        message: 'Meu pedido está atrasado. O que posso fazer?',
    },
    {
        icon: BookOpen,
        title: 'Devoluções',
        message: 'Qual é a política de devolução?',
    },
    {
        icon: ShieldCheck,
        title: 'Cancelamento',
        message: 'Quero cancelar o pedido 12345.',
    },
];

export function ChatInterface({
    token,
    customer,
    onLogout,
}: ChatInterfaceProps) {
    const [sessionId, setSessionId] = useState(
        () => crypto.randomUUID(),
    );

    const [messages, setMessages] =
        useState<Message[]>([]);

    const [input, setInput] = useState('');

    const [loading, setLoading] = useState(false);

    const [progress, setProgress] = useState('');

    const [partialAnswer, setPartialAnswer] =
        useState('');

    const [error, setError] = useState('');

    const [useStreaming, setUseStreaming] =
        useState(true);

    const [pending, setPending] =
        useState<PendingConfirmation | null>(null);

    const activeRequest =
        useRef<AbortController | null>(null);

    const bottomRef =
        useRef<HTMLDivElement>(null);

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

            setPending(
                response.confirmation ?? null,
            );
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

    function handleSubmit(
        event: FormEvent<HTMLFormElement>,
    ) {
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
            <aside className="hidden w-[280px] shrink-0 flex-col border-r border-white/[0.08] bg-zinc-950/80 p-5 md:flex">
                <div className="mb-8 flex items-center gap-3 px-1">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400/20 bg-indigo-500/15 text-indigo-300">
                        <Bot size={24} />
                    </div>

                    <div>
                        <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
                            Nexus Commerce
                        </h1>

                        <p className="mt-0.5 text-xs text-zinc-500">
                            Commerce AI
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={newConversation}
                    disabled={loading || !!pending}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition-all hover:bg-indigo-400 disabled:shadow-none"
                >
                    <Plus size={18} />
                    Nova conversa
                </button>

                <div className="mt-9 space-y-1">
                    <p className="mb-3 px-2 text-[10px] font-semibold tracking-[0.16em] text-zinc-600">
                        ATENDIMENTO
                    </p>

                    {suggestions.map(
                        ({ icon: Icon, title, message }) => (
                            <button
                                key={title}
                                type="button"
                                onClick={() => void sendMessage(message)}
                                disabled={loading || !!pending}
                                className="group flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left text-sm text-zinc-400 transition-all hover:border-white/[0.06] hover:bg-white/[0.04] hover:text-zinc-100"
                            >
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-zinc-500 transition-colors group-hover:bg-indigo-500/10 group-hover:text-indigo-300">
                                    <Icon size={16} />
                                </span>
                                {title}
                            </button>
                        ),
                    )}
                </div>

                <div className="mt-auto space-y-4">
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/[0.06] bg-zinc-900/70 px-3 py-3 text-sm text-zinc-400">
                        <Radio size={16} className="text-zinc-500" />
                        <span className="flex-1">Streaming SSE</span>
                        <span className="relative inline-flex h-5 w-9 items-center">
                            <input
                                type="checkbox"
                                checked={useStreaming}
                                disabled={loading}
                                onChange={(event) =>
                                    setUseStreaming(event.target.checked)
                                }
                                className="peer sr-only"
                            />
                            <span className="absolute inset-0 rounded-full bg-zinc-700 transition-colors peer-checked:bg-indigo-500 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-400" />
                            <span className="absolute left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
                        </span>
                    </label>

                    <div className="border-t border-white/[0.08] pt-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-zinc-900 text-xs font-semibold text-zinc-300">
                                {customer.customerId.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="text-xs text-zinc-500">
                                    Cliente autenticado
                                </p>
                                <p className="mt-1 truncate font-mono text-xs text-zinc-300">
                                    {customer.customerId}
                                </p>
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onLogout}
                        disabled={loading}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-zinc-500 transition-colors hover:bg-white/[0.04] hover:text-zinc-200"
                    >
                        <LogOut size={16} />
                        Sair
                    </button>
                </div>
            </aside>

            <main className="flex min-w-0 flex-1 flex-col">
                <header className="flex items-center justify-between border-b border-white/[0.08] bg-zinc-950/70 px-4 py-3.5 backdrop-blur-xl sm:px-7">
                    <div>
                        <h2 className="text-sm font-semibold tracking-tight text-zinc-100 sm:text-base">
                            Assistente virtual
                        </h2>

                        <p className="mt-1 font-mono text-[11px] text-zinc-500">
                            Sessão {sessionId.slice(0, 8)}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-4">
                        <div className="flex items-center gap-2 rounded-full border border-emerald-500/15 bg-emerald-500/[0.06] px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 sm:px-3 sm:text-xs">
                            <ShieldCheck
                                size={14}
                                className="text-emerald-400"
                            />
                            Autenticado
                        </div>

                        <button
                            aria-label="Nova conversa"
                            type="button"
                            onClick={newConversation}
                            disabled={loading || !!pending}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 md:hidden"
                        >
                            <Plus size={20} />
                        </button>

                        <button
                            aria-label="Sair"
                            type="button"
                            onClick={onLogout}
                            disabled={loading}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 md:hidden"
                        >
                            <LogOut size={20} />
                        </button>
                    </div>
                </header>

                <section className="flex-1 overflow-y-auto px-4 py-6 sm:px-7 sm:py-8">
                    <div className="mx-auto max-w-3xl space-y-6">
                        {messages.length === 0 && (
                            <div className="mx-auto max-w-2xl py-8 text-center sm:py-14">
                                <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-400/15 bg-indigo-500/10 text-indigo-300 shadow-[0_0_60px_rgba(99,102,241,0.12)]">
                                    <Bot size={42} />
                                </div>

                                <h2 className="text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl">
                                    Como posso ajudar?
                                </h2>

                                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-zinc-500">
                                    Consulte seus pedidos, acompanhe
                                    entregas e tire dúvidas sobre as
                                    políticas da Nexus Commerce.
                                </p>

                                <div className="mt-9 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
                                    {suggestions.map(
                                        ({ icon: Icon, title, message }) => (
                                            <button
                                                key={title}
                                                type="button"
                                                disabled={loading}
                                                onClick={() =>
                                                    void sendMessage(message)
                                                }
                                                className="group rounded-2xl border border-white/[0.08] bg-zinc-900/60 p-4 transition-all hover:border-indigo-400/30 hover:bg-zinc-900"
                                            >
                                                <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-300 transition-colors group-hover:bg-indigo-500/15">
                                                    <Icon size={18} />
                                                </span>

                                                <p className="text-sm font-medium text-zinc-200">
                                                    {title}
                                                </p>

                                                <p className="mt-2 text-xs leading-5 text-zinc-500">
                                                    {message}
                                                </p>
                                            </button>
                                        ),
                                    )}
                                </div>
                            </div>
                        )}

                        {messages.map((message) => (
                            <ChatMessage
                                key={message.id}
                                message={message}
                            />
                        ))}

                        {loading && (
                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-zinc-800 text-indigo-300">
                                    <Bot size={20} />
                                </div>

                                <div className="max-w-[min(85%,48rem)] rounded-2xl border border-white/[0.08] bg-zinc-900/80 p-4">
                                    {partialAnswer ? (
                                        <p className="whitespace-pre-wrap break-words text-sm leading-7 text-zinc-200">
                                            {partialAnswer}
                                        </p>
                                    ) : (
                                        <div
                                            role="status"
                                            className="flex items-center gap-2 text-sm text-zinc-500"
                                        >
                                            <LoaderCircle
                                                size={16}
                                                className="animate-spin"
                                            />

                                            {progress || 'Processando...'}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {pending && (
                            <section className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-5">
                                <h3 className="flex items-center gap-2 font-medium text-amber-300">
                                    <AlertTriangle size={20} />
                                    Confirmação necessária
                                </h3>

                                <p className="mt-3 text-sm text-zinc-300">
                                    Pedido: <span className="font-mono font-medium text-amber-200">{pending.orderId}</span>
                                </p>

                                <p className="mt-2 text-xs text-zinc-500">
                                    Válida até{' '}
                                    {new Date(
                                        pending.expiresAt,
                                    ).toLocaleString('pt-BR')}
                                </p>

                                <p className="mt-3 text-xs leading-5 text-zinc-400">
                                    Confirme somente se realmente deseja
                                    solicitar o cancelamento deste pedido.
                                </p>

                                <div className="mt-5 flex flex-wrap gap-3">
                                    <button
                                        type="button"
                                        disabled={loading}
                                        onClick={() =>
                                            decideCancellation('confirm')
                                        }
                                        className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300"
                                    >
                                        Confirmar solicitação
                                    </button>

                                    <button
                                        type="button"
                                        disabled={loading}
                                        onClick={() =>
                                            decideCancellation('reject')
                                        }
                                        className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-zinc-300 transition-colors hover:bg-white/[0.05]"
                                    >
                                        Não cancelar
                                    </button>
                                </div>
                            </section>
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

                <footer className="sticky bottom-0 border-t border-white/[0.08] bg-zinc-950/90 px-4 py-4 backdrop-blur-xl sm:px-7">
                    <form
                        onSubmit={handleSubmit}
                        className="mx-auto max-w-3xl"
                    >
                        <div className="flex items-end gap-3 rounded-2xl border border-white/10 bg-zinc-900/90 p-2.5 shadow-lg shadow-black/10 transition-colors focus-within:border-indigo-400/40 sm:p-3">
                            <textarea
                                aria-label="Mensagem"
                                value={input}
                                onChange={(event) =>
                                    setInput(event.target.value)
                                }
                                disabled={loading || !!pending}
                                maxLength={4000}
                                rows={2}
                                placeholder={
                                    pending
                                        ? 'Confirme ou recuse a solicitação acima.'
                                        : 'Digite sua mensagem...'
                                }
                                className="min-h-12 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-6 text-zinc-100 outline-none placeholder:text-zinc-600"
                            />

                            {loading ? (
                                <button
                                    type="button"
                                    aria-label="Interromper recebimento"
                                    onClick={() =>
                                        activeRequest.current?.abort()
                                    }
                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-200 transition-colors hover:bg-zinc-700"
                                >
                                    <Square size={18} />
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    aria-label="Enviar mensagem"
                                    disabled={!input.trim() || !!pending}
                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white transition-colors hover:bg-indigo-400 disabled:bg-zinc-800 disabled:text-zinc-600"
                                >
                                    <Send size={18} />
                                </button>
                            )}
                        </div>

                        <div className="mt-3 flex justify-between gap-2 text-[11px] text-zinc-600">
                            <span>
                                Assistente de IA · Ambiente demonstrativo
                            </span>

                            <span>
                                {input.length}/4000
                            </span>
                        </div>
                    </form>
                </footer>
            </main>
        </div>
    );
}
