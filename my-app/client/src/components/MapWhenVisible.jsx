import { Suspense, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { lazyWithReload } from '../utils/lazyWithReload';

const GoogleMapsWidget = lazyWithReload(() => import('./GoogleMapsWidget'));

// Google's map is heavy and each one is billed, so it waits until the visitor
// is about to see it. The height is reserved, so that nothing moves.
const MapWhenVisible = () => {
    const ref = useRef(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const observer = new IntersectionObserver(([{ isIntersecting }]) => {
            if (!isIntersecting) return;
            setVisible(true);
            observer.disconnect();
        }, { rootMargin: '200px' });
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, []);

    return (
        <Box ref={ref} sx={{ minHeight: 400 }}>
            {visible && <Suspense fallback={null}><GoogleMapsWidget /></Suspense>}
        </Box>
    );
};

export default MapWhenVisible;
