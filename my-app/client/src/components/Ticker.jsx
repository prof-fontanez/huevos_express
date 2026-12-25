import { useEffect, useState } from 'react';
import { Box, IconButton } from '@mui/material';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { API_BASE_URL } from '../config';
import { useReducedMotion } from '../utils/useReducedMotion';

const Ticker = () => {
    const [announcements, setAnnouncements] = useState([]);
    const reducedMotion = useReducedMotion();
    const [paused, setPaused] = useState(reducedMotion);

    // Function to fetch announcements from the API
    const fetchAnnouncements = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/announcements`);
            const data = await response.json();
            setAnnouncements(data.announcements || []);
        } catch (error) {
            console.error('Failed to fetch announcements:', error);
            setAnnouncements([]);
        }
    };

    useEffect(() => {
        // Initial fetch
        fetchAnnouncements();

        // The server reads them from Google Sheets once a minute at most
        const intervalId = setInterval(fetchAnnouncements, 60 * 1000);

        // Clean up the interval when the component is unmounted
        return () => clearInterval(intervalId);
    }, []);

    if (announcements.length === 0) return null;

    return (
        <Box
            component="section"
            aria-label="Anuncios"
            sx={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                px: 1,
            }}
        >
            <IconButton
                size="small"
                color="inherit"
                aria-label={paused ? 'mover los anuncios' : 'detener los anuncios'}
                onClick={() => setPaused((prev) => !prev)}
            >
                {paused ? <PlayArrowIcon /> : <PauseIcon />}
            </IconButton>
            <Box sx={{ flex: 1, overflow: 'hidden', whiteSpace: paused ? 'normal' : 'nowrap', py: 1, px: 1 }}>
                <Box
                    component="ul"
                    sx={{
                        display: paused ? 'block' : 'inline-block',
                        m: 0,
                        p: 0,
                        listStyle: 'none',
                        typography: 'body1',
                        color: 'inherit',
                        animation: paused ? 'none' : 'scroll-left 20s linear infinite',
                        '@keyframes scroll-left': {
                            '0%': { transform: 'translateX(100vw)' },
                            '100%': { transform: 'translateX(-100%)' },
                        },
                    }}
                >
                    {announcements.map((msg, index) => (
                        <Box key={index} component="li" sx={{ display: 'inline', mr: 4 }}>
                            <span aria-hidden="true">📢</span> {msg}
                        </Box>
                    ))}
                </Box>
            </Box>
        </Box>
    );
};

export default Ticker;
