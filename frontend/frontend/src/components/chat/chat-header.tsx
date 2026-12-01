'use client';

import {
    LogOut,
    Plus,
    ShieldCheck,
} from 'lucide-react';

interface ChatHeaderProps {
    sessionId: string;
    disabled: boolean;
    hasPendingConfirmation: boolean;
    onNewConversation: () => void;
    onLogout: () => void;
}

export function ChatHeader({
    sessionId,
    disabled,
    hasPendingConfirmation,
    onNewConversation,
    onLogout,
}: ChatHeaderProps) {
    return (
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
                    onClick={onNewConversation}
                    disabled={disabled || hasPendingConfirmation}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 md:hidden"
                >
                    <Plus size={20} />
                </button>

                <button
                    aria-label="Sair"
                    type="button"
                    onClick={onLogout}
                    disabled={disabled}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 md:hidden"
                >
                    <LogOut size={20} />
                </button>
            </div>
        </header>
    );
}
