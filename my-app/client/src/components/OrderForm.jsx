import { Suspense, useEffect, useState } from 'react';
import { Backdrop, Button, CircularProgress, Typography } from '@mui/material';
import { API_BASE_URL } from '../config';
import { lazyWithReload } from '../utils/lazyWithReload';
import { loadPayment } from '../utils/storedPayment';

const OrderFormDialog = lazyWithReload(() => import('./OrderFormDialog'));

// The button. The form itself is large, so it loads when it is needed.
const OrderForm = ({ buttonLabel = 'Forma de pedido', buttonSize = 'medium' }) => {
    const [open, setOpen] = useState(false);
    const [needed, setNeeded] = useState(() => Boolean(loadPayment())); // continues a payment
    const [pricing, setPricing] = useState({ prices: {}, athMovil: false });

    const loadPricing = () => {
        fetch(`${API_BASE_URL}/api/payments/prices`)
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error(res.status))))
            .then(setPricing)
            // Without prices, the form still takes orders to be paid on delivery
            .catch((err) => console.error('Order prices not available:', err));
    };

    useEffect(loadPricing, []);

    const handleOpen = () => {
        loadPricing();
        setNeeded(true);
        setOpen(true);
    };

    return (
        <>
            <Button variant="contained" size={buttonSize} onClick={handleOpen}>
                {buttonLabel}
            </Button>
            <Typography variant='body2'>Tres platos o más</Typography>
            {needed && (
                <Suspense
                    fallback={(
                        <Backdrop open sx={{ zIndex: 'modal' }}>
                            <CircularProgress color="inherit" aria-label="Cargando la forma de pedido" />
                        </Backdrop>
                    )}
                >
                    <OrderFormDialog open={open} setOpen={setOpen} pricing={pricing} loadPricing={loadPricing} />
                </Suspense>
            )}
        </>
    );
};

export default OrderForm;
