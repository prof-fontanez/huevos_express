import { Box, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import SocialMedia from './SocialMedia';
import WebmasterInfo from './WebmasterInfo';
import CommercialLicense from './CommercialLicense';
import BusinessAddress from './BusinessAddress';
import { LAST_UPDATE } from '../config';

const Footer = () => {
    const currentYear = new Date().getFullYear();

    return (
        <Box
            component="footer"
            sx={{
                backgroundColor: 'primary.main',
                color: 'primary.contrastText',
                textAlign: 'center',
                py: 3,
                mt: 2,
            }}
        >
            <BusinessAddress />
            <SocialMedia />
            <CommercialLicense />
            <WebmasterInfo />
            <Typography variant="body2" sx={{ mt: 2 }}>
                <Link component={RouterLink} to="/privacidad" color="inherit" underline="always">
                    Política de privacidad
                </Link>
            </Typography>
            <Typography variant="body2" align="center" sx={{ p: 2, textAlign: 'center' }}>
                © 2025 - {currentYear} Huevos Express PR. Derechos Reservados.
            </Typography>
            <Typography variant="caption" textAlign="center">
                Última actualización: {LAST_UPDATE}
            </Typography>
        </Box>
    );
};

export default Footer;
