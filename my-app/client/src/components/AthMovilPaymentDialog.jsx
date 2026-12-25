import { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Button,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Typography,
} from '@mui/material';
import { API_BASE_URL } from '../config';

const POLL_MS = 3000;

const PROBLEMS = {
    CANCELLED: 'El pago fue cancelado o expiró. No se le cobró.',
    FAILED: 'ATH Móvil no pudo procesar el pago. Verifique su cuenta e intente de nuevo.',
    REVIEW: 'No pudimos confirmar si el pago se procesó. No pague otra vez: verifique su cuenta de ATH Móvil y comuníquese con nosotros.',
};

// Waits for the customer to confirm the payment in the ATH Móvil app. The server
// does the charging; this only shows how it is going.
const AthMovilPaymentDialog = ({ payment, onCompleted, onClose }) => {
    const [status, setStatus] = useState('OPEN');
    const [cancelling, setCancelling] = useState(false);
    const [error, setError] = useState('');
    const onCompletedRef = useRef(onCompleted);
    useEffect(() => { onCompletedRef.current = onCompleted; }, [onCompleted]);

    const url = `${API_BASE_URL}/api/payments/ath-movil/${payment.id}`;
    const waiting = status === 'OPEN' || status === 'AUTHORIZING';

    useEffect(() => {
        let stopped = false;
        let timer;

        const check = async () => {
            clearTimeout(timer);
            let next = 'OPEN';
            try {
                const res = await fetch(url);
                if (res.status === 404) {
                    next = 'CANCELLED';
                } else if (res.ok) {
                    const data = await res.json();
                    if (stopped) return;
                    next = data.status;
                    if (next === 'COMPLETED') {
                        stopped = true;
                        onCompletedRef.current();
                        return;
                    }
                }
            } catch {
                // No connection for a moment: keep checking
            }
            if (stopped) return;
            if (PROBLEMS[next]) {
                setStatus(next);
            } else {
                clearTimeout(timer);
                timer = setTimeout(check, POLL_MS);
            }
        };

        // Check right away when the customer comes back from the app
        const onVisible = () => {
            if (document.visibilityState === 'visible') check();
        };

        if (waiting) {
            check();
            document.addEventListener('visibilitychange', onVisible);
        }
        return () => {
            stopped = true;
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [url, waiting]);

    const handleCancel = async () => {
        setCancelling(true);
        setError('');
        try {
            const res = await fetch(`${url}/cancel`, { method: 'POST' });
            if (!res.ok) throw new Error();
            const data = await res.json();
            if (data.status === 'CANCELLED') onClose();
            // Otherwise it was already being charged: the next check says how it ended
        } catch {
            setError('No se pudo cancelar. Intente de nuevo.');
        } finally {
            setCancelling(false);
        }
    };

    return (
        <Dialog open aria-labelledby="ath-movil-title" aria-describedby="ath-movil-steps">
            <DialogTitle id="ath-movil-title">Pago con ATH Móvil</DialogTitle>
            <DialogContent id="ath-movil-steps">
                {waiting ? (
                    <Stack spacing={2} alignItems="center" textAlign="center">
                        <CircularProgress aria-label="Esperando el pago" />
                        <Typography>
                            Abra la app de ATH Móvil y confirme el pago de <strong>${payment.total.toFixed(2)}</strong>.
                        </Typography>
                        <Typography variant="body2">
                            Tiene 10 minutos. Regrese a esta página después de confirmar.
                        </Typography>
                        {error && <Alert severity="error">{error}</Alert>}
                    </Stack>
                ) : (
                    <Alert severity="warning">{PROBLEMS[status]}</Alert>
                )}
            </DialogContent>
            <DialogActions>
                {waiting ? (
                    <Button onClick={handleCancel} disabled={cancelling}>Cancelar pago</Button>
                ) : (
                    <Button onClick={onClose} autoFocus>Volver a la orden</Button>
                )}
            </DialogActions>
        </Dialog>
    );
};

export default AthMovilPaymentDialog;
