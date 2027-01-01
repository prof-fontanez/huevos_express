// The order that customers write in the form

export const EMPTY_ORDER = {
    name: '',
    business: '',
    address: '',
    city: '',
    zip: '',
    phone: '',
    email: '',
    qty: '3',
    type: 'Platos',
    priority: 'normal',
    message: '',
};

// Same limits as the server (server/utils/orders.js)
export const QUANTITIES = {
    Platos: ['3', '4', '5', '6', '7', '8', '9', '10', '11'],
    Caja: ['1', '2', '3'],
};

const REQUIRED = ['name', 'address', 'city', 'zip', 'phone', 'email'];

// In cents, to avoid rounding errors. null if something has no price.
export const getTotal = ({ type, qty, priority }, prices) => {
    const isHighPriority = priority === 'alta';
    if (!prices[type] || (isHighPriority && !prices.alta)) return null;
    return Math.round((prices[type] * qty + (isHighPriority ? prices.alta : 0)) * 100) / 100;
};

// Returns what is wrong in each field: { zip: 'Requerido' }. `athPhone` is only
// for ATH Móvil orders.
export const getOrderErrors = (order, athPhone) => {
    const errors = {};
    REQUIRED.forEach((field) => {
        if (!order[field].trim()) errors[field] = 'Requerido';
    });
    if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email)) errors.email = 'Correo inválido';
    if (athPhone !== undefined && !/^1?\d{10}$/.test(athPhone.replace(/\D/g, ''))) errors.athPhone = 'Teléfono inválido';
    return errors;
};
