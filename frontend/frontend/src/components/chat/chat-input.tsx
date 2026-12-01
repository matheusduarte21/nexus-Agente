'use client';

import type {
    FormEvent,
} from 'react';

import {
    Send,
    Square,
} from 'lucide-react';

interface ChatInputProps {
    input: string;
    loading: boolean;
    hasPendingConfirmation: boolean;
    onInputChange: (value: string) => void;
    onSubmit: (event: FormEvent<HTMLFormElement>) => void;
    onAbort: () => void;
}

export function ChatInput({
    input,
    loading,
    hasPendingConfirmation,
    onInputChange,
    onSubmit,
    onAbort,
}: ChatInputProps) {
    return (
        <footer className="sticky bottom-0 border-t border-white/[0.08] bg-zinc-950/90 px-4 py-4 backdrop-blur-xl sm:px-7">
            <form
                onSubmit={onSubmit}
                className="mx-auto max-w-3xl"
            >
                <div className="flex items-end gap-3 rounded-2xl border border-white/10 bg-zinc-900/90 p-2.5 shadow-lg shadow-black/10 transition-colors focus-within:border-indigo-400/40 sm:p-3">
                    <textarea
                        aria-label="Mensagem"
                        value={input}
                        onChange={(event) => onInputChange(event.target.value)}
                        disabled={loading || hasPendingConfirmation}
                        maxLength={4000}
                        rows={2}
                        placeholder={
                            hasPendingConfirmation
                                ? 'Confirme ou recuse a solicitação acima.'
                                : 'Digite sua mensagem...'
                        }
                        className="min-h-12 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-6 text-zinc-100 outline-none placeholder:text-zinc-600"
                    />

                    {loading ? (
                        <button
                            type="button"
                            aria-label="Interromper recebimento"
                            onClick={onAbort}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-200 transition-colors hover:bg-zinc-700"
                        >
                            <Square size={18} />
                        </button>
                    ) : (
                        <button
                            type="submit"
                            aria-label="Enviar mensagem"
                            disabled={!input.trim() || hasPendingConfirmation}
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

                    <span>{input.length}/4000</span>
                </div>
            </form>
        </footer>
    );
}
