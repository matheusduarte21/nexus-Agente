import {
    Bot,
} from 'lucide-react';

import { suggestions } from './suggestions';

interface ChatSuggestionsProps {
    disabled: boolean;
    onSelect: (message: string) => void;
}

export function ChatSuggestions({
    disabled,
    onSelect,
}: ChatSuggestionsProps) {
    return (
        <div className="mx-auto max-w-2xl py-8 text-center sm:py-14">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-400/15 bg-indigo-500/10 text-indigo-300 shadow-[0_0_60px_rgba(99,102,241,0.12)]">
                <Bot size={42} />
            </div>

            <h2 className="text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl">
                Como posso ajudar?
            </h2>

            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-zinc-500">
                Consulte seus pedidos, acompanhe entregas e tire dúvidas sobre
                as políticas da Nexus Commerce.
            </p>

            <div className="mt-9 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
                {suggestions.map(({ icon: Icon, title, message }) => (
                    <button
                        key={title}
                        type="button"
                        disabled={disabled}
                        onClick={() => onSelect(message)}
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
                ))}
            </div>
        </div>
    );
}
