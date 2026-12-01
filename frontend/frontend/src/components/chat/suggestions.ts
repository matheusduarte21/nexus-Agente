import {
    BookOpen,
    Package,
    ShieldCheck,
    Truck,
} from 'lucide-react';

export const suggestions = [
    {
        icon: Package,
        title: 'Consultar pedido',
        message: 'Qual o status do pedido 12345?',
    },
    {
        icon: Truck,
        title: 'Entregas',
        message: 'Meu pedido está atrasado. O que posso fazer?',
    },
    {
        icon: BookOpen,
        title: 'Devoluções',
        message: 'Qual é a política de devolução?',
    },
    {
        icon: ShieldCheck,
        title: 'Cancelamento',
        message: 'Quero cancelar o pedido 12345.',
    },
];
