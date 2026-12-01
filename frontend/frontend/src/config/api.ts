export function getApiUrl(): string {
    const url =
        process.env.NEXT_PUBLIC_API_URL ??
        'http://127.0.0.1:3000';

    if (
        url !== 'http://127.0.0.1:3000' &&
        url !== 'http://localhost:3000'
    ) {
        throw new Error('Invalid demo API URL');
    }

    return url;
}
