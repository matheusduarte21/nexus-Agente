import {
    Bot,
    LoaderCircle,
} from 'lucide-react';

interface LoadingIndicatorProps {
    partialAnswer: string;
    progress: string;
}

export function LoadingIndicator({
    partialAnswer,
    progress,
}: LoadingIndicatorProps) {
    return (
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
    );
}
