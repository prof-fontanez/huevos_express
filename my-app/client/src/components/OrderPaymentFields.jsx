import { FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, TextField } from '@mui/material';

// How it is paid. Only shown when ATH Móvil is available.
const OrderPaymentFields = ({ method, onMethodChange, athPhone, onAthPhoneChange, phone, error }) => (
    <>
        <FormControl component="fieldset" fullWidth margin="dense">
            <FormLabel id="payment-label" component="legend">Método de pago</FormLabel>
            <RadioGroup
                aria-labelledby="payment-label"
                name="paymentMethod"
                value={method}
                onChange={(e) => onMethodChange(e.target.value)}
            >
                <FormControlLabel value="entrega" control={<Radio />} label="Pagar al recibir" />
                <FormControlLabel value="ath" control={<Radio />} label="ATH Móvil" />
            </RadioGroup>
        </FormControl>
        {method === 'ath' && (
            <TextField
                label="Teléfono de ATH Móvil"
                type="tel"
                fullWidth
                margin="dense"
                value={athPhone}
                onChange={(e) => onAthPhoneChange(e.target.value)}
                placeholder={phone}
                error={!!error}
                helperText={error || 'Déjelo en blanco si es el mismo de arriba'}
            />
        )}
    </>
);

export default OrderPaymentFields;
