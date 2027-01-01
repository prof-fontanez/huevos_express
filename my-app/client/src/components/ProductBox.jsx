import { useEffect, useState, useCallback } from 'react';
import {
    Card,
    CardContent,
    CardMedia,
    Typography,
    Box,
    Fade,
    Skeleton,
    Tooltip,
    IconButton,
    useTheme,
    useMediaQuery,
    Alert,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { API_BASE_URL, IS_DEV } from '../config';
import { useReducedMotion } from '../utils/useReducedMotion';

const mockProducts = [
    {
        id: 'mock-1',
        title: 'Producto A (Mock)',
        description: 'Descripción simulada A',
        price: '$4.99',
        image_url: 'https://images.pexels.com/photos/2014422/pexels-photo-2014422.jpeg',
        has_tooltip: true,
        tooltip_msg: 'Este es un producto simulado.',
    },
    {
        id: 'mock-2',
        title: 'Producto B (Mock)',
        description: 'Descripción simulada B',
        price: '$5.99',
        image_url: 'https://images.pexels.com/photos/2014422/pexels-photo-2014422.jpeg',
        has_tooltip: false,
        tooltip_msg: '',
    },
    {
        id: 'mock-3',
        title: 'Producto C (Mock)',
        description: 'Descripción simulada C',
        price: '$6.99',
        image_url: 'https://images.pexels.com/photos/2014422/pexels-photo-2014422.jpeg',
        has_tooltip: true,
        tooltip_msg: 'Simulación de tooltip para el producto.',
    },
];

const CAROUSEL_DURATION = 5000;

const ProductBox = () => {
    const theme = useTheme();
    const isMd = useMediaQuery(theme.breakpoints.up('md'));
    const isSm = useMediaQuery(theme.breakpoints.up('sm'));

    const visibleCount = isMd ? 3 : isSm ? 2 : 1;

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [paused, setPaused] = useState(useReducedMotion());
    const [focused, setFocused] = useState(false); // with the keyboard
    const [visible, setVisible] = useState(true);

    const fetchProducts = async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/products`);
            if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
            const data = await res.json();
            setProducts(data);
            setError(false);
        } catch (err) {
            console.error('Failed to fetch products:', err.message);
            if (IS_DEV) {
                setProducts(mockProducts);
            } else {
                setError(true);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProducts();
    }, []);

    const maxIndex = Math.max(0, products.length - visibleCount);

    const goTo = useCallback((index) => {
        setVisible(false);
        setTimeout(() => {
            setCurrentIndex(index);
            setVisible(true);
        }, 300);
    }, []);

    const handlePrev = () => {
        goTo(currentIndex === 0 ? maxIndex : currentIndex - 1);
    };

    const handleNext = useCallback(() => {
        goTo(currentIndex >= maxIndex ? 0 : currentIndex + 1);
    }, [currentIndex, maxIndex, goTo]);

    useEffect(() => {
        if (paused || focused || products.length === 0 || products.length <= visibleCount) return;
        const interval = setInterval(handleNext, CAROUSEL_DURATION);
        return () => clearInterval(interval);
    }, [paused, focused, handleNext, products.length, visibleCount]);

    if (loading) {
        return (
            // The space on top is for the carousel controls, which only the smaller screens need
            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, pt: { xs: '92px', md: 0 } }}>
                {[...Array(visibleCount)].map((_, i) => (
                    <Card
                        key={i}
                        sx={{
                            width: { xs: 280, sm: 300 },
                            height: 300,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            boxShadow: 3,
                            p: 2,
                        }}
                    >
                        <Skeleton variant="rectangular" width="100%" height={160} />
                        <Skeleton variant="text" width="60%" height={32} />
                        <Skeleton variant="text" width="40%" height={32} />
                        <Skeleton variant="text" width="80%" height={24} />
                    </Card>
                ))}
            </Box>
        );
    }
    if (error) {
        return (
            <Box sx={{
                width: '100%',
                mt: 2,
                display: 'flex',
                justifyContent: 'center',
            }}>
                <Alert
                    severity="error"
                    sx={{
                        width: { xs: '100%', sm: '50%', md: '20%' },
                        textAlign: 'center',
                    }}
                >
                    <Typography variant="body1" fontWeight="bold" sx={{ mb: 1 }}>
                        La información del producto no está disponible en este momento.
                    </Typography>
                    <Typography variant="caption">
                        Por favor contacte al administrador si continúa viendo este mensaje.
                    </Typography>
                </Alert>
            </Box>
        );
    }
    const visibleProducts = products.slice(currentIndex, currentIndex + visibleCount);

    return (
        <Box
            role="group"
            aria-label="Productos"
            onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
            onBlur={() => setFocused(false)}
            sx={{ width: '100%' }}
        >

            {/* Carousel controls - only show if there are more products than visible */}
            {products.length > visibleCount && (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, mb: 2 }}>
                    <IconButton aria-label="producto anterior" onClick={handlePrev}>
                        <ArrowBackIosNewIcon />
                    </IconButton>
                    <IconButton aria-label={paused ? "reanudar los productos" : "pausar los productos"} onClick={() => setPaused((p) => !p)}>
                        {paused ? <PlayArrowIcon /> : <PauseIcon />}
                    </IconButton>
                    <IconButton aria-label="producto siguiente" onClick={handleNext}>
                        <ArrowForwardIosIcon />
                    </IconButton>
                </Box>
            )}

            {/* Slide indicator - only show if there are more products than visible */}
            {products.length > visibleCount && (
                <Typography variant="body2" sx={{ textAlign: 'center', mb: 2, color: 'text.secondary' }}>
                    {currentIndex + 1} – {Math.min(currentIndex + visibleCount, products.length)} / {products.length}
                </Typography>
            )}

            {/* Cards */}
            <Box
                aria-live={paused || focused ? 'polite' : 'off'}
                sx={{
                    opacity: visible ? 1 : 0,
                    transition: 'opacity 300ms ease-in-out',
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 2,
                }}
            >
                {visibleProducts.map((product) => (
                    <Card
                        key={product.id}
                        sx={{
                            width: { xs: 280, sm: 300 },
                            height: 300,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            boxShadow: 3,
                            p: 2,
                            textAlign: 'center',
                        }}
                    >
                        <CardMedia
                            component="img"
                            image={product.image_url}
                            alt=""
                            sx={{
                                height: 160, // fixed, so that nothing moves when the photo loads
                                width: 'auto',
                                maxWidth: '100%',
                                objectFit: 'contain',
                                mb: 2,
                            }}
                        />
                        <CardContent
                            sx={{
                                flexGrow: 1,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 2,
                                width: '100%',
                                p: 0,
                            }}
                        >
                            <Typography variant="h6" component="h2">{product.title}</Typography>
                            {product.price && (
                                <Typography variant="h6" component="p" color="text.primary" sx={{ mt: 'auto' }}>
                                    {product.price}
                                </Typography>
                            )}
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="body2" color="text.primary">
                                    {product.description}
                                </Typography>
                                {(product.has_tooltip && product.tooltip_msg) ? (
                                    <Tooltip
                                        title={product.tooltip_msg}
                                        enterTouchDelay={0}
                                        leaveTouchDelay={3000}
                                        disableInteractive
                                        slots={{ transition: Fade }}
                                        slotProps={{
                                            transition: { timeout: 300 },
                                            popper: {
                                                modifiers: [
                                                    { name: 'preventOverflow', options: { boundary: 'viewport' } },
                                                    { name: 'offset', options: { offset: [0, 8] } },
                                                    { name: 'flip', options: { enabled: true } },
                                                ],
                                            },
                                        }}
                                    >
                                        <IconButton aria-label={`más información: ${product.tooltip_msg}`} size="small">
                                            <InfoOutlinedIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                ) : null}
                            </Box>
                        </CardContent>
                    </Card>
                ))}
            </Box>
        </Box>
    );
};

export default ProductBox;