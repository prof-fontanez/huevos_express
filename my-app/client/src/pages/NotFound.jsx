import { Box, Button, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { usePageTitle } from '../utils/usePageTitle';

const NotFound = () => {
    usePageTitle('Página no encontrada');

    return (
        <Box sx={{ textAlign: 'center', py: 6 }}>
            {/* Vercel answers 200 for every address, so this keeps the page out of Google */}
            <meta name="robots" content="noindex" />
            <Typography variant="h1" sx={{ fontSize: { xs: '1.75rem', md: '2.5rem' }, mb: 2 }}>
                Página no encontrada
            </Typography>
            <Typography variant="body1" sx={{ mb: 3 }}>
                La página que busca no existe o cambió de dirección.
            </Typography>
            <Button variant="contained" component={RouterLink} to="/">
                Volver al inicio
            </Button>
        </Box>
    );
};

export default NotFound;
