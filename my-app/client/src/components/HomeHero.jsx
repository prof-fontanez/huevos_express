import { useEffect, useState } from 'react';
import { Box, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import OrderForm from './OrderForm';
import { API_BASE_URL } from '../config';

// Top of the homepage: what we sell, the prices, and the order button.
const HomeHero = () => {
    const [products, setProducts] = useState([]);

    useEffect(() => {
        fetch(`${API_BASE_URL}/api/products/products-with-price`)
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error(res.status))))
            .then(setProducts)
            // Without prices, customers can still order
            .catch((err) => console.error('Product prices not available:', err));
    }, []);

    return (
        <Box
            component="section"
            aria-labelledby="home-hero-title"
            sx={{
                display: 'flex',
                flexDirection: { xs: 'column', md: 'row' },
                alignItems: 'center',
                justifyContent: 'center',
                gap: { xs: 2, md: 6 },
                mb: { xs: 6, md: 8 },
            }}
        >
            <Box
                component="img"
                src="/home.webp" // index.html loads it early
                fetchPriority="high"
                alt="Cartones de huevos frescos del país"
                sx={{
                    width: { xs: '100%', md: '45%' },
                    height: { xs: 180, md: 360 },
                    objectFit: 'cover',
                    borderRadius: 2,
                }}
            />
            <Box sx={{ textAlign: 'center', flex: 1, width: '100%', maxWidth: 480 }}>
                <Typography
                    id="home-hero-title"
                    variant="h1"
                    sx={{ fontSize: { xs: '2rem', md: '2.75rem' }, mb: 1 }}
                >
                    Huevos frescos del país
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                    Frescos diariamente de la granja a tu casa.
                </Typography>

                {/* Keeps its height while the prices load, so the button does not move */}
                <Box sx={{ minHeight: 64, mb: 2 }}>
                    {products.map(({ id, title, price }) => (
                        <Typography key={id} variant="h6" component="p">
                            {title}:{' '}
                            <Box component="span" sx={{ color: 'primary.main', fontWeight: 700 }}>
                                {price}
                            </Box>
                        </Typography>
                    ))}
                </Box>

                <OrderForm buttonLabel="Hacer un pedido" buttonSize="large" />

                <Link component={RouterLink} to="/product" sx={{ display: 'inline-block', mt: 1 }}>
                    Ver productos y horario
                </Link>
            </Box>
        </Box>
    );
};

export default HomeHero;
