import { useEffect, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';

const FADE_DURATION = 800;

// Moves through `count` slides, one every `duration` ms. While `paused`, it stops, and then goes on with
// the time that was left.
const useSlides = (count, duration, paused) => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [visible, setVisible] = useState(true);

    const intervalRef = useRef(null);
    const remainingRef = useRef(duration);
    const lastTickRef = useRef(null);

    useEffect(() => {
        if (paused) {
            // Pause — save remaining time
            clearInterval(intervalRef.current);
            if (lastTickRef.current) {
                remainingRef.current -= Date.now() - lastTickRef.current;
            }
            return;
        }

        // Resume — start with remaining time then use full duration
        const startSlide = () => {
            setVisible(false);
            setTimeout(() => {
                setCurrentIndex((prev) => (prev + 1) % count);
                setVisible(true);
            }, FADE_DURATION);
        };

        lastTickRef.current = Date.now();
        const timeout = setTimeout(() => {
            startSlide();
            lastTickRef.current = Date.now();
            remainingRef.current = duration;
            intervalRef.current = setInterval(() => {
                startSlide();
                lastTickRef.current = Date.now();
            }, duration);
        }, remainingRef.current);

        return () => {
            clearTimeout(timeout);
            clearInterval(intervalRef.current);
        };
    }, [paused, count, duration]);

    return { currentIndex, visible };
};

// slides: [{ image, alt, caption }]. duration: ms per slide. The sx props set the size of the frame, the
// fit of the image, and the space around the caption.
const Slideshow = ({ title, intro, slides, duration, frameSx, imageSx, captionSx }) => {
    const [paused, setPaused] = useState(false);
    const { currentIndex, visible } = useSlides(slides.length, duration, paused);
    const slide = slides[currentIndex];

    return (
        <Box
            sx={{
                maxWidth: '1200px',
                margin: '0 auto',
                paddingLeft: 2,
                paddingRight: 2,
                paddingBottom: 2,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
            }}
        >
            <Typography variant="h4" sx={{ mb: intro ? 2 : 4 }}>{title}</Typography>
            {intro && (
                <Typography variant="body2" sx={{ mb: 4, textAlign: 'center' }}>{intro}</Typography>
            )}

            {/* Slide counter */}
            <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
                {currentIndex + 1} / {slides.length}
            </Typography>

            {/* Slide container */}
            <Box
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                onTouchStart={() => setPaused(true)}
                onTouchEnd={() => setPaused(false)}
                sx={{
                    opacity: visible ? 1 : 0,
                    transition: `opacity ${FADE_DURATION}ms ease-in-out`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    width: '100%',
                }}
            >
                {/* Image + overlay container */}
                <Box
                    sx={{
                        position: 'relative',
                        width: { xs: '100%', md: '60%' },
                        borderRadius: 2,
                        overflow: 'hidden',
                        ...frameSx,
                    }}
                >
                    <Box
                        component="img"
                        src={slide.image}
                        alt={slide.alt}
                        loading="lazy"
                        sx={{ width: '100%', objectFit: 'cover', display: 'block', ...imageSx }}
                    />
                    <Box
                        sx={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            bgcolor: 'rgba(0, 0, 0, 0.5)',
                            textAlign: 'center',
                            ...captionSx,
                        }}
                    >
                        {slide.caption}
                    </Box>
                </Box>
            </Box>

            {/* Preload next image */}
            <Box
                component="img"
                src={slides[(currentIndex + 1) % slides.length].image}
                alt=""
                sx={{ display: 'none' }}
            />
        </Box>
    );
};

export default Slideshow;
