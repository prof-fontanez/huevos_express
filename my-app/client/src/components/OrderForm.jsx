import { useEffect, useRef, useState } from 'react';
// import { useNavigate } from 'react-router-dom';
import {
    Alert,
    Modal,
    Box,
    Stack,
    TextField,
    Typography,
    Tooltip,
    IconButton,
    RadioGroup,
    FormControlLabel,
    Radio,
    Button,
    FormLabel,
    FormControl,
    Select,
    MenuItem,
    InputLabel,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import AthMovilPaymentDialog from './AthMovilPaymentDialog';
import OrderSubmittedDialog from './OrderSubmittedDialog';
import { API_BASE_URL } from '../config';
import emailjs from '@emailjs/browser';
import { visuallyHidden } from '@mui/utils';

const PRIORITY_HELP = 'Baja: 3 a 5 días hábiles. Normal: 2 a 3 días hábiles. Alta: 1 día hábil.';

// Remembers a payment in progress, in case the phone reloads the page while the
// customer is in the ATH Móvil app.
const PAYMENT_KEY = 'athMovilPayment';

const loadPayment = () => {
    try {
        return JSON.parse(sessionStorage.getItem(PAYMENT_KEY));
    } catch {
        return null;
    }
};

const storePayment = (payment) => {
    try {
        if (payment) sessionStorage.setItem(PAYMENT_KEY, JSON.stringify(payment));
        else sessionStorage.removeItem(PAYMENT_KEY);
    } catch {
        // Storage is blocked: only the reload case is lost
    }
};

// Keeps an unfinished order when the customer closes the form or changes pages.
// It is only in memory, so a refresh clears it: shared devices keep no addresses.
let draft = {};

const isValidPhone = (phone) => /^1?\d{10}$/.test(phone.replace(/\D/g, ''));

const OrderForm = ({ buttonLabel = 'Forma de pedido', buttonSize = 'medium' }) => {
    // const navigate = useNavigate();

    const [errors, setErrors] = useState({});
    const [confirmationOpen, setConfirmationOpen] = useState(false);
    const [open, setOpen] = useState(false);

    const defaultFormData = {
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

    const DEFAULT_PAYMENT_METHOD = 'ath'; // 'entrega' or 'ath'

    const [payment, setPayment] = useState(loadPayment); // { id, total, order }
    const [formData, setFormData] = useState(payment?.order ?? draft.formData ?? defaultFormData);
    const [pricing, setPricing] = useState({ prices: {}, athMovil: false });
    const [paymentMethod, setPaymentMethod] = useState(draft.paymentMethod ?? DEFAULT_PAYMENT_METHOD);
    const [athPhone, setAthPhone] = useState(draft.athPhone ?? '');
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const formRef = useRef(null);
    const showErrorRef = useRef(false);

    // After trying to order, goes to the first field with a problem. Screen
    // readers then say its name and what is wrong.
    useEffect(() => {
        if (!showErrorRef.current) return;
        showErrorRef.current = false;
        formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
    }, [errors]);

    useEffect(() => {
        draft = { formData, paymentMethod, athPhone };
    }, [formData, paymentMethod, athPhone]);

    const loadPricing = () => {
        fetch(`${API_BASE_URL}/api/payments/prices`)
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error(res.status))))
            .then(setPricing)
            // Without prices, the form still takes orders to be paid on delivery
            .catch((err) => console.error('Order prices not available:', err));
    };

    useEffect(loadPricing, []);

    const { prices } = pricing;
    const isHighPriority = formData.priority === 'alta';
    const total = prices[formData.type] && (!isHighPriority || prices.alta)
        ? Math.round((prices[formData.type] * formData.qty + (isHighPriority ? prices.alta : 0)) * 100) / 100
        : null;
    const canPayOnline = pricing.athMovil && total !== null;
    const payOnline = canPayOnline && paymentMethod === 'ath';

    const qtyOptions = formData.type === 'Caja'
        ? ['1', '2', '3']
        : ['3', '4', '5', '6', '7', '8', '9', '10', '11'];

    const validateForm = () => {
        const newErrors = {};

        if (!formData.name.trim()) newErrors.name = 'Requerido';
        if (!formData.address.trim()) newErrors.address = 'Requerido';
        if (!formData.city.trim()) newErrors.city = 'Requerido';
        if (!formData.zip.trim()) newErrors.zip = 'Requerido';
        if (!formData.phone.trim()) newErrors.phone = 'Requerido';

        // Email format check
        if (!formData.email.trim()) {
            newErrors.email = 'Requerido';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = 'Correo inválido';
        }

        if (!formData.qty) newErrors.qty = 'Requerido';
        if (!formData.type) newErrors.type = 'Requerido';
        if (!formData.priority) newErrors.priority = 'Requerido';

        if (payOnline && !isValidPhone(athPhone || formData.phone)) {
            newErrors.athPhone = 'Teléfono inválido';
        }

        showErrorRef.current = true;
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleTypeChange = (e) => {
        const newType = e.target.value;
        const newQty = newType === 'Caja' ? '1' : '3';

        setFormData((prev) => ({
            ...prev,
            type: newType,
            qty: newQty,
        }));

        setErrors((prev) => ({
            ...prev,
            qty: '',
            type: '',
        }));
    };

    const handleChange = (e) => {
        const { name } = e.target;
        const value = name === 'zip' ? e.target.value.replace(/\D/g, '') : e.target.value;
        setFormData((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: '' }));
    };

    // Emails a pay-on-delivery order to the business. The payment goes in the message
    // so that it shows up without changing the EmailJS template.
    // The server emails ATH Móvil orders (server/utils/orderEmail.js).
    const sendOrderEmail = () => {
        const fullAddress = `${formData.address}, ${formData.city}, PR ${formData.zip}`;
        const googleMapsLink = `https://www.google.com/maps?q=${encodeURIComponent(fullAddress)}`;
        const message = [
            formData.message,
            total !== null && `Total: $${total.toFixed(2)}`,
            'Pago: al recibir',
        ].filter(Boolean).join('\n');

        return emailjs.send(
            'service_ftvabkw',
            'template_0wvhq0f',
            { ...formData, business: formData.business.trim() || 'N/A', message, googleMapsLink },
            'Zvmp-FaoqlRvuxVVp'
        );
    };

    const resetForm = () => {
        setFormData(defaultFormData);
        setPaymentMethod(DEFAULT_PAYMENT_METHOD);
        setAthPhone('');
        setErrors({});
    };

    const finishOrder = () => {
        setConfirmationOpen(true);
        setOpen(false);
        resetForm();
        // navigate('/thankyou');
    };

    const submitPayOnDelivery = async () => {
        try {
            await sendOrderEmail();
        } catch (error) {
            console.error('Email error:', error);
            // So that the business can call the customer
            const { name, phone, email } = formData;
            fetch(`${API_BASE_URL}/api/notify-order/failed`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, phone, email }),
            }).catch((err) => console.error('Failed order not reported:', err));
            alert('No se pudo enviar la orden. Intente de nuevo.');
            return;
        }

        // Alerts the business
        fetch(`${API_BASE_URL}/api/notify-order`, { method: 'POST' })
            .catch(err => console.error('Order alert failed:', err));

        finishOrder();
    };

    const startAthMovilPayment = async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/payments/ath-movil`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    order: formData,
                    athPhone: athPhone || formData.phone,
                    expectedTotal: total,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                if (res.status === 409) loadPricing();
                setSubmitError(data.message);
                return;
            }
            const newPayment = { ...data, order: formData };
            storePayment(newPayment);
            setPayment(newPayment);
        } catch (error) {
            console.error('ATH Móvil payment error:', error);
            setSubmitError('Error de conexión. Intente de nuevo.');
        }
    };

    const handleSubmit = async () => {
        setSubmitError('');
        if (!validateForm()) return;

        setSubmitting(true);
        await (payOnline ? startAthMovilPayment() : submitPayOnDelivery());
        setSubmitting(false);
    };

    const handlePaid = () => {
        storePayment(null);
        setPayment(null);
        finishOrder();
    };

    const handlePaymentClosed = () => {
        storePayment(null);
        setPayment(null);
        setOpen(true);
    };

    const handleCancel = () => {
        setOpen(false);
        resetForm();
    };

    // Esc or a click outside: keeps what was typed. Ignored while an order is
    // being sent, so that it cannot be reopened and sent twice.
    const handleClose = () => {
        if (!submitting) setOpen(false);
    };

    const handleOpen = () => {
        loadPricing();
        setErrors({});
        setSubmitError('');
        setOpen(true);
    };

    return (
        <>
            <Button variant="contained" size={buttonSize} onClick={handleOpen}>
                {buttonLabel}
            </Button>
            <Typography variant='body2'>Tres platos o más</Typography>
            <Modal open={open} onClose={handleClose}>
                <Box
                    ref={formRef}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="order-form-title"
                    sx={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: '95%',
                        maxWidth: 400,
                        minWidth: 280,
                        maxHeight: '95vh',
                        backgroundColor: '#FFF8DC',
                        borderRadius: 8,
                        boxShadow: 24,
                        padding: 4,
                        overflowY: 'auto',
                        '@media (max-width: 1024px)': { width: '80%' },
                        '@media (max-width: 768px)': { width: '85%' },
                        '@media (max-width: 600px)': { width: '90%' },
                        '@media (max-width: 400px)': { width: '95%' },
                    }}
                >
                    <Typography id="order-form-title" variant="h6" component="h2" gutterBottom>
                        Nueva Orden
                    </Typography>
                    <TextField
                        label="Nombre"
                        name="name"
                        type="text"
                        autoComplete="name"
                        fullWidth
                        margin="dense"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="Nombre Y. Apellido"
                        error={!!errors.name}
                        helperText={errors.name}
                        required
                    />
                    <TextField
                        label="Nombre del negocio (opcional)"
                        name="business"
                        type="text"
                        autoComplete="organization"
                        fullWidth
                        margin="dense"
                        value={formData.business}
                        onChange={handleChange}
                        placeholder="Mi Negocio"
                    />
                    <TextField
                        label="Dirección"
                        name="address"
                        type="text"
                        autoComplete="street-address"
                        fullWidth
                        margin="dense"
                        value={formData.address}
                        onChange={handleChange}
                        error={!!errors.address}
                        helperText={errors.address}
                        required
                    />
                    <TextField
                        label="Pueblo"
                        name="city"
                        type="text"
                        autoComplete="address-level2"
                        fullWidth
                        margin="dense"
                        value={formData.city}
                        onChange={handleChange}
                        error={!!errors.city}
                        helperText={errors.city}
                        required
                    />
                    <TextField
                        label="Código Postal"
                        name="zip"
                        type="text"
                        autoComplete="postal-code"
                        slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                        fullWidth
                        margin="dense"
                        value={formData.zip}
                        onChange={handleChange}
                        error={!!errors.zip}
                        helperText={errors.zip}
                        required
                    />
                    <TextField
                        label="Teléfono"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        fullWidth
                        margin="dense"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="(123) 456-7890"
                        error={!!errors.phone}
                        helperText={errors.phone}
                        required
                    />
                    <TextField
                        label="Correo electrónico"
                        name="email"
                        type="email"
                        autoComplete="email"
                        fullWidth
                        margin="dense"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="nombre@email.com"
                        error={!!errors.email}
                        helperText={errors.email}
                        required
                    />
                    <Box display="flex" gap={2} marginY={1}>
                        <FormControl fullWidth margin="dense">
                            <InputLabel id="qty-label">Cantidad</InputLabel>
                            <Select
                                labelId="qty-label"
                                name="qty"
                                value={formData.qty}
                                onChange={handleChange}
                                label="Cantidad"
                                required
                                error={!!errors.qty}
                            >
                                {qtyOptions.map((qty) => (
                                    <MenuItem key={qty} value={qty}>
                                        {qty}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <FormControl fullWidth margin="dense">
                            <InputLabel id="type-label">Tipo</InputLabel>
                            <Select
                                labelId="type-label"
                                name="type"
                                value={formData.type}
                                onChange={handleTypeChange}
                                label="Tipo"
                                required
                                error={!!errors.type}
                            >
                                <MenuItem value="Caja">Caja</MenuItem>
                                <MenuItem value="Platos">Platos</MenuItem>
                            </Select>
                        </FormControl>
                    </Box>
                    <Typography variant="caption" component="p">
                        1 plato = 30 huevos · 1 caja = 12 platos
                    </Typography>
                    <FormControl margin="normal">
                        <FormControl component="fieldset">
                            <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                                <FormLabel id="priority-label" component="legend">Prioridad</FormLabel>
                                <Tooltip
                                    title={PRIORITY_HELP}
                                    enterTouchDelay={0}
                                    leaveTouchDelay={3000} // Stays open briefly
                                    disableInteractive
                                >
                                    <IconButton aria-label={`más información: ${PRIORITY_HELP}`} size="small">
                                        <InfoOutlinedIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            </Stack>

                            <RadioGroup
                                row
                                aria-labelledby="priority-label"
                                name="priority"
                                value={formData.priority}
                                onChange={handleChange}
                                required
                            >
                                <FormControlLabel value="baja" control={<Radio />} label="Baja" />
                                <FormControlLabel value="normal" control={<Radio />} label="Normal" />
                                <FormControlLabel value="alta" control={<Radio />} label="Alta" />
                            </RadioGroup>
                            {prices.alta && (
                                <Typography variant="body2">
                                    Prioridad alta: cargo adicional de ${prices.alta.toFixed(2)}
                                </Typography>
                            )}
                        </FormControl>
                    </FormControl>
                    <TextField
                        label="Mensaje (opcional)"
                        name="message"
                        fullWidth
                        margin="dense"
                        value={formData.message}
                        onChange={handleChange}
                        multiline
                        rows={2}
                    />
                    {/* Read aloud when the quantity, type or priority changes it */}
                    <Box role="status">
                        {total !== null && (
                            <Typography variant="h6" component="p" mt={1}>Total: ${total.toFixed(2)}</Typography>
                        )}
                    </Box>
                    {canPayOnline && (
                        <FormControl component="fieldset" fullWidth margin="dense">
                            <FormLabel id="payment-label" component="legend">Método de pago</FormLabel>
                            <RadioGroup
                                aria-labelledby="payment-label"
                                name="paymentMethod"
                                value={paymentMethod}
                                onChange={(e) => setPaymentMethod(e.target.value)}
                            >
                                <FormControlLabel value="entrega" control={<Radio />} label="Pagar al recibir" />
                                <FormControlLabel value="ath" control={<Radio />} label="ATH Móvil" />
                            </RadioGroup>
                        </FormControl>
                    )}
                    {payOnline && (
                        <TextField
                            label="Teléfono de ATH Móvil"
                            type="tel"
                            fullWidth
                            margin="dense"
                            value={athPhone}
                            onChange={(e) => {
                                setAthPhone(e.target.value);
                                setErrors((prev) => ({ ...prev, athPhone: '' }));
                            }}
                            placeholder={formData.phone}
                            error={!!errors.athPhone}
                            helperText={errors.athPhone || 'Déjelo en blanco si es el mismo de arriba'}
                        />
                    )}
                    {submitError && <Alert severity="error" sx={{ mt: 1 }}>{submitError}</Alert>}
                    <Box role="status" sx={visuallyHidden}>{submitting && 'Enviando la orden'}</Box>
                    <Box mt={2} display="flex" justifyContent="space-between">
                        <Button onClick={handleCancel}>Cancelar</Button>
                        <Button variant="contained" onClick={handleSubmit} disabled={submitting}>
                            Ordenar
                        </Button>
                    </Box>
                </Box>
            </Modal>
            {payment && (
                <AthMovilPaymentDialog
                    key={payment.id}
                    payment={payment}
                    onCompleted={handlePaid}
                    onClose={handlePaymentClosed}
                />
            )}
            <OrderSubmittedDialog
                open={confirmationOpen}
                onClose={() => setConfirmationOpen(false)}
            />
        </>
    );
};

export default OrderForm;
