import {
    identitySchema,
} from '@/types/chat';

import type {
    CustomerIdentity,
} from '@/types/chat';

import { getApiUrl } from '@/config/api';
import { ApiError } from './api-error';

export async function authenticate(
    token: string,
): Promise<CustomerIdentity> {
    const response = await fetch(
        `${getApiUrl()}/auth/me`,
        {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/json',
            },

            credentials: 'omit',
            cache: 'no-store',
            redirect: 'error',

            signal: AbortSignal.timeout(5000),
        },
    );

    if (!response.ok) {
        throw new ApiError(response.status);
    }

    const payload: unknown = await response.json();

    return identitySchema.parse(payload);
}
