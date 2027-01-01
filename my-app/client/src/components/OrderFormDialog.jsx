import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Modal, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import AthMovilPaymentDialog from './AthMovilPaymentDialog';
import OrderContactFields from './OrderContactFields';
import OrderDetailsFields from './OrderDetailsFields';
import OrderPaymentFields from './OrderPaymentFields';
import OrderSubmittedDialog from './OrderSubmittedDialog';
import { API_BASE_URL } from '../config';
import { EMPTY_ORDER, QUANTITIES, getOrderErrors, getTotal } from '../utils/order';
import { loadPayment, storePayment } from '../utils/storedPayment';

const DEFAULT_PAYMENT_METHOD = 'ath'; // 'entrega' or 'ath'

// Keeps an unfinished order when the customer closes the form or changes pages.
// It is only in memory, so a refresh clears it: shared devices keep no addresses.
let draft = {};

const post = async (path, body) => {
    const res = await fetch(API_BASE_URL + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    return { ok: res.ok, status: res.status, data: await res.json() };
};

const OrderFormDialog = ({ open, setOpen, pricing, loadPricing }) => {
    const [payment, setPayment] = useState(loadPayment); // { id, total, order }
    const [order, setOrder] = useState(payment?.order ?? draft.order ?? EMPTY_ORDER);
    const [paymentMethod, setPaymentMethod] = useState(draft.paymentMethod ?? DEFAULT_PAYMENT_METHOD);
    const [athPhone, setAthPhone] = useState(draft.athPhone ?? '');
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const [confirmationOpen, setConfirmationOpen] = useState(false);
    const formRef = useRef(null);
    const showErrorRef = useRef(false);
    const sentRef = useRef({}); // { id, content } of the last pay-on-delivery order we tried

    // After trying to order, goes to the first field with a problem. Screen
    // readers then say its name and what is wrong.
    useEffect(() => {
        if (!showErrorRef.current) return;
        showErrorRef.current = false;
        formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
    }, [errors]);

    useEffect(() => {
        draft = { order, paymentMethod, athPhone };
    }, [order, paymentMethod, athPhone]);

    // Without prices, the form still takes orders to be paid on delivery
    const { prices } = pricing;
    const total = getTotal(order, prices);
    const canPayOnline = pricing.athMovil && total !== null;
    const payOnline = canPayOnline && paymentMethod === 'ath';

    const handleChange = ({ target: { name, value } }) => {
        setOrder((prev) => ({
            ...prev,
            [name]: name === 'zip' ? value.replace(/\D/g, '') : value,
            ...(name === 'type' && { qty: QUANTITIES[value][0] }),
        }));
        setErrors((prev) => ({ ...prev, [name]: '' }));
    };

    const handleAthPhoneChange = (value) => {
        setAthPhone(value);
        setErrors((prev) => ({ ...prev, athPhone: '' }));
    };

    const clearMessages = () => {
        setErrors({});
        setSubmitError('');
    };

    const resetForm = () => {
        setOrder(EMPTY_ORDER);
        setPaymentMethod(DEFAULT_PAYMENT_METHOD);
        setAthPhone('');
        clearMessages();
    };

    const finishOrder = () => {
        setConfirmationOpen(true);
        setOpen(false);
        resetForm();
    };

    // The same order keeps its id, so that trying again never sends it twice
    const getOrderId = () => {
        const content = JSON.stringify(order);
        if (sentRef.current.content !== content) sentRef.current = { id: crypto.randomUUID(), content };
        return sentRef.current.id;
    };

    const sendOrder = async () => {
        const { ok, status, data } = payOnline
            ? await post('/api/payments/ath-movil', { order, athPhone: athPhone || order.phone, expectedTotal: total })
            : await post('/api/orders', { id: getOrderId(), order, expectedTotal: total });

        if (!ok) {
            if (status === 409) loadPricing(); // the price changed
            setSubmitError(data.message ?? 'No se pudo enviar la orden. Intente de nuevo o llámenos.');
        } else if (payOnline) {
            const newPayment = { ...data, order };
            storePayment(newPayment);
            setPayment(newPayment);
        } else {
            sentRef.current = {};
            finishOrder();
        }
    };

    const handleSubmit = async () => {
        setSubmitError('');
        const newErrors = getOrderErrors(order, payOnline ? athPhone || order.phone : undefined);
        showErrorRef.current = true;
        setErrors(newErrors);
        if (Object.keys(newErrors).length) return;

        setSubmitting(true);
        try {
            await sendOrder();
        } catch (error) {
            console.error('Order not sent:', error);
            setSubmitError('Error de conexión. Intente de nuevo o llámenos.');
        }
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
        if (submitting) return;
        setOpen(false);
        clearMessages();
    };

    return (
        <>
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
                    <OrderContactFields order={order} errors={errors} onChange={handleChange} />
                    <OrderDetailsFields order={order} highPriorityPrice={prices.alta} onChange={handleChange} />
                    {/* Read aloud when the quantity, type or priority changes it */}
                    <Box role="status">
                        {total !== null && (
                            <Typography variant="h6" component="p" mt={1}>Total: ${total.toFixed(2)}</Typography>
                        )}
                    </Box>
                    {canPayOnline && (
                        <OrderPaymentFields
                            method={paymentMethod}
                            onMethodChange={setPaymentMethod}
                            athPhone={athPhone}
                            onAthPhoneChange={handleAthPhoneChange}
                            phone={order.phone}
                            error={errors.athPhone}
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

export default OrderFormDialog;
