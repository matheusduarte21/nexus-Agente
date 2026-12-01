'use client';

import {
    Bot,
    LogOut,
    Plus,
    Radio,
} from 'lucide-react';

import type {
    CustomerIdentity,
} from '@/types/chat';

import { suggestions } from './suggestions';

interface SidebarProps {
    customer: CustomerIdentity;
    disabled: boolean;
    hasPendingConfirmation: boolean;
    useStreaming: boolean;
    onNewConversation: () => void;
    onSendMessage: (message: string) => void;
    onLogout: () => void;
    onStreamingChange: (enabled: boolean) => void;
}

export function Sidebar({
    customer,
    disabled,
    hasPendingConfirmation,
    useStreaming,
    onNewConversation,
    onSendMessage,
    onLogout,
    onStreamingChange,
}: SidebarProps) {
    return (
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
                onClick={onNewConversation}
                disabled={disabled || hasPendingConfirmation}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition-all hover:bg-indigo-400 disabled:shadow-none"
            >
                <Plus size={18} />
                Nova conversa
            </button>

            <div className="mt-9 space-y-1">
                <p className="mb-3 px-2 text-[10px] font-semibold tracking-[0.16em] text-zinc-600">
                    ATENDIMENTO
                </p>

                {suggestions.map(({ icon: Icon, title, message }) => (
                    <button
                        key={title}
                        type="button"
                        onClick={() => onSendMessage(message)}
                        disabled={disabled || hasPendingConfirmation}
                        className="group flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left text-sm text-zinc-400 transition-all hover:border-white/[0.06] hover:bg-white/[0.04] hover:text-zinc-100"
                    >
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-zinc-500 transition-colors group-hover:bg-indigo-500/10 group-hover:text-indigo-300">
                            <Icon size={16} />
                        </span>
                        {title}
                    </button>
                ))}
            </div>

            <div className="mt-auto space-y-4">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/[0.06] bg-zinc-900/70 px-3 py-3 text-sm text-zinc-400">
                    <Radio size={16} className="text-zinc-500" />
                    <span className="flex-1">Streaming SSE</span>
                    <span className="relative inline-flex h-5 w-9 items-center">
                        <input
                            type="checkbox"
                            checked={useStreaming}
                            disabled={disabled}
                            onChange={(event) =>
                                onStreamingChange(event.target.checked)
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
                    disabled={disabled}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-zinc-500 transition-colors hover:bg-white/[0.04] hover:text-zinc-200"
                >
                    <LogOut size={16} />
                    Sair
                </button>
            </div>
        </aside>
    );
}
