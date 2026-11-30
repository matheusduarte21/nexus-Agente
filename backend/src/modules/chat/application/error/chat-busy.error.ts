export class ChatBusyError extends Error {
    constructor() {
        super('Session already processing a message');
        this.name = 'ChatBusyError';
    }
}