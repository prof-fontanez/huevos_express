import { TextField } from '@mui/material';

const FIELDS = [
    { name: 'name', label: 'Nombre', autoComplete: 'name', placeholder: 'Nombre Y. Apellido', required: true },
    { name: 'business', label: 'Nombre del negocio (opcional)', autoComplete: 'organization', placeholder: 'Mi Negocio' },
    { name: 'address', label: 'Dirección', autoComplete: 'street-address', required: true },
    { name: 'city', label: 'Pueblo', autoComplete: 'address-level2', required: true },
    { name: 'zip', label: 'Código Postal', autoComplete: 'postal-code', required: true, slotProps: { htmlInput: { inputMode: 'numeric' } } },
    { name: 'phone', label: 'Teléfono', type: 'tel', autoComplete: 'tel', placeholder: '(123) 456-7890', required: true },
    { name: 'email', label: 'Correo electrónico', type: 'email', autoComplete: 'email', placeholder: 'nombre@email.com', required: true },
];

// Who orders, and where it goes
const OrderContactFields = ({ order, errors, onChange }) => FIELDS.map((field) => (
    <TextField
        key={field.name}
        type="text"
        fullWidth
        margin="dense"
        {...field}
        value={order[field.name]}
        onChange={onChange}
        error={!!errors[field.name]}
        helperText={errors[field.name]}
    />
));

export default OrderContactFields;
