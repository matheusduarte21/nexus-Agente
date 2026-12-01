export class ApiError extends Error {
    constructor(public readonly status: number) {
        super('API request failed');
        this.name = 'ApiError';
    }
}

export function getErrorMessage(
    error: unknown,
): string {
    if (error instanceof ApiError) {
        switch (error.status) {
            case 400:
                return 'Solicitação inválida.';

            case 401:
                return 'Token inválido ou sessão não autorizada.';

            case 403:
                return 'Acesso não autorizado.';

            case 409:
                return 'Esta sessão está processando outra operação.';

            case 429:
                return 'Limite de mensagens atingido. Aguarde antes de tentar novamente.';

            case 503:
                return 'Serviço temporariamente indisponível.';
        }
    }

    return 'Não foi possível concluir a comunicação. O resultado de uma operação já enviada pode estar pendente.';
}
