import { useState } from 'react';
import { Typography, Dialog, DialogContent, DialogTitle, IconButton, Link } from "@mui/material";
import CloseIcon from '@mui/icons-material/Close';
import { visuallyHidden } from '@mui/utils';

const CommercialLicense = () => {
    const [open, setOpen] = useState(false);

    const handleOpen = () => setOpen(true);
    const handleClose = () => setOpen(false);

    return (
        <>
            <Typography
                variant="body2"
                sx={{ marginTop: 1, textAlign: 'center' }}
            >
                Comercio registrado:{' '}
                <Link
                    component="button"
                    variant="body2"
                    color="inherit"
                    underline="always"
                    onClick={handleOpen}
                    aria-label="0186581-0023, ver el certificado"
                    sx={{ verticalAlign: 'baseline' }}
                >
                    0186581-0023
                </Link>
            </Typography>

            <Dialog
                open={open}
                onClose={handleClose}
                sx={{
                    '& .MuiDialog-paper': {
                        maxWidth: '90%',
                        maxHeight: '90%',
                        p: 0,
                        backgroundColor: 'transparent',
                        boxShadow: 'none',
                    },
                }}
            >
                <DialogTitle sx={visuallyHidden}>Certificado de Registro de Comerciante</DialogTitle>
                <DialogContent sx={{ position: 'relative', p: 0 }}>
                    <IconButton aria-label="cerrar el certificado"
                        onClick={handleClose}
                        sx={{ position: 'absolute', top: 8, right: 8, color: 'white', bgcolor: 'rgba(0, 0, 0, 0.7)', '&:hover': { bgcolor: 'black' }, zIndex: 1 }}
                    >
                        <CloseIcon />
                    </IconButton>
                    <img
                        src="./certificado_hacienda.jpg"
                        alt="Certificado de Registro de Comerciante del Departamento de Hacienda de Puerto Rico. Huevos Express PR, número 0186581-0023. Comerciante de negocio ambulante. Emitido el 25 de abril de 2025. Expira el 31 de mayo de 2026."
                        style={{ width: '100%', height: 'auto', borderRadius: 8 }}
                    />
                </DialogContent>
            </Dialog>
        </>
    );
};

export default CommercialLicense;
