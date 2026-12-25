import { Typography } from '@mui/material';

// The certificate itself is not shown, to keep the owner's address private.
const CommercialLicense = () => (
    <Typography variant="body2" sx={{ marginTop: 1, textAlign: 'center' }}>
        Comercio registrado: 0186581-0011, válido hasta el 31 de mayo de 2028
    </Typography>
);

export default CommercialLicense;
