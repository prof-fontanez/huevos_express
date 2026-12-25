import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { useReducedMotion } from '../utils/useReducedMotion';

const FADE_DURATION = 800;

// Moves through `count` slides, one every `duration` ms. While `paused`, it
// stops, and then goes on with the time that was left. `move(-1)` and `move(1)`
// change the slide by hand.
const useSlides = (count, duration, paused) => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [visible, setVisible] = useState(true);

    const fadeRef = useRef(null);
    const timedIndexRef = useRef(0);
    const remainingRef = useRef(duration);

    const move = useCallback((step) => {
        setVisible(false);
        clearTimeout(fadeRef.current);
        fadeRef.current = setTimeout(() => {
            setCurrentIndex((prev) => (prev + step + count) % count);
            setVisible(true);
        }, FADE_DURATION);
    }, [count]);

    useEffect(() => {
        if (timedIndexRef.current !== currentIndex) {
            // A new slide. The fade before it is part of its time.
            timedIndexRef.current = currentIndex;
            remainingRef.current = duration - FADE_DURATION;
        }
        if (paused) return;

        const startedAt = Date.now();
        const timeout = setTimeout(() => move(1), remainingRef.current);
        return () => {
            clearTimeout(timeout);
            remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAt));
        };
    }, [currentIndex, paused, duration, move]);

    useEffect(() => () => clearTimeout(fadeRef.current), []);

    return { currentIndex, visible, move };
};

// slides: [{ image, alt, caption }]. duration: ms per slide. The sx props set the
// size of the frame, the fit of the image, and the space around the caption.
// titleTag is "h2" on a page that already has a main heading.
const Slideshow = ({ title, titleTag = 'h1', intro, slides, duration, frameSx, imageSx, captionSx }) => {
    const reducedMotion = useReducedMotion();
    const [stopped, setStopped] = useState(reducedMotion);
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false); // with the keyboard
    const { currentIndex, visible, move } = useSlides(slides.length, duration, stopped || hovered || focused);
    const slide = slides[currentIndex];

    return (
        <Box
            role="group"
            aria-roledescription="carrusel"
            aria-label={title}
            onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
            onBlur={() => setFocused(false)}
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
            <Typography variant="h4" component={titleTag} sx={{ mb: 2 }}>{title}</Typography>
            {intro && (
                <Typography variant="body2" sx={{ mb: 2, textAlign: 'center' }}>{intro}</Typography>
            )}

            {/* Controls and slide counter */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <IconButton aria-label="foto anterior" onClick={() => move(-1)}>
                    <ArrowBackIosNewIcon />
                </IconButton>
                <IconButton
                    aria-label={stopped ? 'reanudar las fotos' : 'pausar las fotos'}
                    onClick={() => setStopped((prev) => !prev)}
                >
                    {stopped ? <PlayArrowIcon /> : <PauseIcon />}
                </IconButton>
                <IconButton aria-label="foto siguiente" onClick={() => move(1)}>
                    <ArrowForwardIosIcon />
                </IconButton>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {currentIndex + 1} / {slides.length}
                </Typography>
            </Box>

            {/* Slide container. Read aloud only when the visitor changes the slide */}
            <Box
                aria-live={stopped || focused ? 'polite' : 'off'}
                aria-atomic="true"
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                onTouchStart={() => setHovered(true)}
                onTouchEnd={() => setHovered(false)}
                sx={{
                    opacity: visible ? 1 : 0,
                    transition: reducedMotion ? 'none' : `opacity ${FADE_DURATION}ms ease-in-out`,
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
                            bgcolor: 'rgba(0, 0, 0, 0.65)', // dark enough to read over any photo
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
