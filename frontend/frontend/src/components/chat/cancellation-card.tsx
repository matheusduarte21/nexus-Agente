import {
    AlertTriangle,
} from 'lucide-react';

import type {
    PendingConfirmation,
} from '@/types/chat';

interface CancellationCardProps {
    confirmation: PendingConfirmation;
    disabled: boolean;
    onDecision: (decision: 'confirm' | 'reject') => void;
}

export function CancellationCard({
    confirmation,
    disabled,
    onDecision,
}: CancellationCardProps) {
    return (
        <section className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-5">
            <h3 className="flex items-center gap-2 font-medium text-amber-300">
                <AlertTriangle size={20} />
                Confirmação necessária
            </h3>

            <p className="mt-3 text-sm text-zinc-300">
                Pedido:{' '}
                <span className="font-mono font-medium text-amber-200">
                    {confirmation.orderId}
                </span>
            </p>

            <p className="mt-2 text-xs text-zinc-500">
                Válida até{' '}
                {new Date(confirmation.expiresAt).toLocaleString('pt-BR')}
            </p>

            <p className="mt-3 text-xs leading-5 text-zinc-400">
                Confirme somente se realmente deseja
                solicitar o cancelamento deste pedido.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
                <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onDecision('confirm')}
                    className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300"
                >
                    Confirmar solicitação
                </button>

                <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onDecision('reject')}
                    className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-zinc-300 transition-colors hover:bg-white/[0.05]"
                >
                    Não cancelar
                </button>
            </div>
        </section>
    );
}
