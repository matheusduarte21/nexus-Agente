
import {
    Bot,
    User,
    BookOpen,
    FileText,
} from 'lucide-react';

import type {
    ChatMessage as Message,
} from '@/lib/chat.types';

interface ChatMessageProps {
    message: Message;
}

function AnswerContent({ content }: { content: string }) {
    const labels = /^(Pedido|Status|Previsão de entrega|Valor total|Elegível para cancelamento)\s*:\s*(.+)$/i;

    return (
        <div className="space-y-2 text-sm leading-7">
            {content.split('\n').map((line, index) => {
                const match = line.trim().match(labels);

                if (!match) {
                    return (
                        <p
                            key={index}
                            className="whitespace-pre-wrap break-words"
                        >
                            {line || '\u00a0'}
                        </p>
                    );
                }

                const [, label, value] = match;
                const isStatus = label.toLowerCase() === 'status';
                const isDanger =
                    isStatus && /cancelad[oa]|falha|não elegível/i.test(value);
                const isOverdue = isStatus && /atrasado/i.test(value);
                const isDateOrAmount =
                    /previsão|valor total/i.test(label);
                const isEligibility =
                    label.toLowerCase() === 'elegível para cancelamento';

                return (
                    <p
                        key={index}
                        className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border border-white/[0.06] bg-black/15 px-3 py-1.5"
                    >
                        <span className="text-xs font-medium text-zinc-500">
                            {label}
                        </span>
                        {isStatus ? (
                            <span
                                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                    isDanger
                                        ? 'border-red-500/20 bg-red-500/10 text-red-300'
                                        : isOverdue
                                          ? 'border-amber-500/20 bg-amber-500/10 text-amber-300'
                                          : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                                }`}
                            >
                                {value}
                            </span>
                        ) : (
                            <span
                                className={`font-medium ${
                                    isDateOrAmount
                                        ? 'font-mono text-emerald-300'
                                        : isEligibility
                                          ? /^(sim|true|eleg[ií]vel)\b/i.test(value)
                                              ? 'text-emerald-300'
                                              : 'text-amber-300'
                                          : label.toLowerCase() === 'pedido'
                                            ? 'font-mono text-indigo-200'
                                            : 'text-zinc-100'
                                }`}
                            >
                                {value}
                            </span>
                        )}
                    </p>
                );
            })}
        </div>
    );
}

export function ChatMessage({
    message,
}: ChatMessageProps) {
    const isUser = message.role === 'user';

    return (
        <article
            className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''
                }`}
        >
            <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${isUser
                        ? 'border-indigo-400/20 bg-indigo-500 text-white'
                        : 'border-white/[0.08] bg-zinc-800 text-indigo-300'
                    }`}
            >
                {isUser ? (
                    <User size={20} />
                ) : (
                    <Bot size={20} />
                )}
            </div>

            <div
                className={`min-w-0 max-w-[min(85%,48rem)] rounded-2xl px-4 py-3.5 ${isUser
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-950/20'
                        : 'border border-white/[0.08] bg-zinc-900/80 text-zinc-200 shadow-sm shadow-black/10'
                    }`}
            >
                {isUser ? (
                    <p className="whitespace-pre-wrap break-words text-sm leading-7">
                        {message.content}
                    </p>
                ) : (
                    <AnswerContent content={message.content} />
                )}

                {!!message.sources?.length && (
                    <section className="mt-4 border-t border-white/[0.08] pt-3">
                        <h3 className="mb-2.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                            <BookOpen size={14} />
                            Fontes consultadas
                        </h3>

                        <div className="flex flex-wrap gap-2">
                            {message.sources.map((source) => (
                                <div
                                    key={source.chunkId}
                                    title={`${source.sourceKey} · ${source.title}`}
                                    className="flex min-w-0 max-w-full items-start gap-2 rounded-lg border border-white/[0.08] bg-zinc-950/60 px-3 py-2"
                                >
                                    <FileText
                                        size={15}
                                        className="mt-0.5 shrink-0 text-indigo-300"
                                    />

                                    <div className="min-w-0">
                                        <p className="break-words text-xs font-medium text-zinc-200">
                                            {source.title}
                                        </p>

                                        <p className="break-all text-[11px] text-zinc-500">
                                            {source.sourceKey}
                                        </p>

                                        <p className="mt-1 text-[10px] text-zinc-600">
                                            Versão {source.version}
                                            {' · '}
                                            Trecho {source.chunkIndex + 1}

                                            {source.pageNumber !== null &&
                                                ` · Página ${source.pageNumber}`}

                                            {source.section &&
                                                ` · ${source.section}`}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </article>
    );
}
