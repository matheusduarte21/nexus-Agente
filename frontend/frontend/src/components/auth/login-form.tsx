'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';

import {
    Bot,
    ShieldCheck,
    LoaderCircle,
    ArrowRight,
    Eye,
    EyeOff,
    Lock,
    CircleAlert,
} from 'lucide-react';

import {
    authenticate,
} from '@/services/auth.service';

import { getErrorMessage } from '@/services/api-error';

import type {
    CustomerIdentity,
} from '@/types/chat';

interface LoginFormProps {
    onAuthenticated: (
        token: string,
        customer: CustomerIdentity,
    ) => void;
}

export function LoginForm({
    onAuthenticated,
}: LoginFormProps) {
    const [token, setToken] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [visible, setVisible] = useState(false);

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (loading) return;

        setError('');
        setLoading(true);

        try {
            const credential = token.trim();

            const customer =
                await authenticate(credential);

            onAuthenticated(
                credential,
                customer,
            );

            setToken('');
        } catch (error: unknown) {
            setError(getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#09090b] p-5 sm:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600/10 blur-[120px]" />
            <section className="relative w-full max-w-md rounded-3xl border border-white/[0.08] bg-zinc-900/80 p-6 shadow-[0_24px_100px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-8">
                <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-400/20 bg-indigo-500/15 text-indigo-300 shadow-inner shadow-indigo-300/10">
                        <Bot size={24} />
                    </div>

                    <div>
                        <h1 className="text-base font-semibold leading-tight tracking-tight text-zinc-100">
                            Nexus Commerce AI
                        </h1>

                        <p className="text-sm text-slate-400">
                            Assistente de atendimento
                        </p>
                    </div>
                </div>

                <div className="my-7 border-t border-white/[0.08]" />

                <h2 className="text-xl font-semibold tracking-tight text-zinc-100">
                    Acesse sua conta
                </h2>

                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                    Informe seu token de demonstração para
                    iniciar o atendimento.
                </p>

                <form
                    onSubmit={handleSubmit}
                    className="mt-6"
                >
                    <label
                        htmlFor="access-token"
                        className="mb-2 block text-sm font-medium text-zinc-200"
                    >
                        Token de acesso
                    </label>

                    <div className="relative">
                        <Lock
                            size={16}
                            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                        <input
                            id="access-token"
                            type={visible ? 'text' : 'password'}
                            value={token}
                            onChange={(event) =>
                                setToken(event.target.value)
                            }
                            placeholder="Informe seu token"
                            autoComplete="off"
                            spellCheck={false}
                            maxLength={2048}
                            required
                            disabled={loading}
                            aria-invalid={!!error}
                            aria-describedby={
                                error ? 'token-error' : undefined
                            }
                            className={`h-12 w-full rounded-xl border bg-zinc-950/80 pl-10 pr-11 text-sm text-zinc-100 placeholder:text-zinc-600 transition-all focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                                error
                                    ? 'border-red-800 focus:border-red-600 focus:ring-red-600/30'
                                    : 'border-white/10 focus:border-indigo-400/70 focus:ring-indigo-500/20'
                            }`}
                        />

                        <button
                            type="button"
                            onClick={() => setVisible((v) => !v)}
                            aria-label={
                                visible
                                    ? 'Ocultar token'
                                    : 'Mostrar token'
                            }
                            aria-pressed={visible}
                            className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-500 transition-all hover:bg-white/5 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60"
                        >
                            {visible ? (
                                <EyeOff size={16} />
                            ) : (
                                <Eye size={16} />
                            )}
                        </button>
                    </div>

                    {error && (
                        <p
                            id="token-error"
                            role="alert"
                            className="mt-3 flex items-start gap-2 rounded-lg border border-red-900/60 bg-red-950/40 p-3 text-sm text-red-300"
                        >
                            <CircleAlert
                                size={16}
                                className="mt-0.5 shrink-0"
                            />
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={loading || !token.trim()}
                        className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition-all hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {loading ? 'Validando...' : 'Entrar'}

                        {loading ? (
                            <LoaderCircle
                                size={16}
                                className="animate-spin"
                            />
                        ) : (
                            <ArrowRight size={16} />
                        )}
                    </button>
                </form>

                <p className="mx-auto mt-7 flex w-fit items-center justify-center gap-2 rounded-full border border-emerald-500/15 bg-emerald-500/[0.06] px-3 py-1.5 text-xs text-emerald-300/80">
                    <ShieldCheck size={14} className="text-emerald-400" />
                    Ambiente de demonstração autenticado
                </p>
            </section>
        </main>
    );
}