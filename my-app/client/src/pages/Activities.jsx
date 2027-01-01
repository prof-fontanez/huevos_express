import { useEffect, useState } from 'react';
import { Box, Typography, CircularProgress } from '@mui/material';
import dayjs from 'dayjs';
import { API_BASE_URL } from '../config';
import { PR_TIMEZONE, parseEventDateTime } from '../utils/eventUtils';
import YearSection from '../components/YearSection';
import { usePageTitle } from '../utils/usePageTitle';

const Activities = () => {
    usePageTitle('Calendario');
    const [groupedEvents, setGroupedEvents] = useState({});
    const [loading, setLoading] = useState(true);

    const fetchEvents = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/events?ts=${Date.now()}`);
            if (!response.ok) throw new Error(response.status);
            const { events } = await response.json();
            const data = Array.isArray(events) ? events : [];

            const now = dayjs().tz(PR_TIMEZONE);
            const upcoming = data
                .map((event) => {
                    const parsedDateTime = parseEventDateTime(event.date, event.time);
                    if (!parsedDateTime) return null;
                    return {
                        ...event,
                        startDateTime: parsedDateTime.startDateTime,
                        endDateTime: parsedDateTime.endDateTime,
                    };
                })
                .filter(event => event && event.startDateTime.isAfter(now))
                .sort((a, b) => a.startDateTime.unix() - b.startDateTime.unix());

            const grouped = upcoming.reduce((acc, event) => {
                const year = event.startDateTime.year();
                const month = event.startDateTime.format('MMMM');
                const monthNum = event.startDateTime.month();

                acc[year] = acc[year] || {};
                acc[year][monthNum] = acc[year][monthNum] || {
                    name: month,
                    events: []
                };
                acc[year][monthNum].events.push(event);
                return acc;
            }, {});

            setGroupedEvents(grouped);
        } catch (error) {
            console.error('Failed to fetch events:', error);
            setGroupedEvents({});
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEvents();
    }, []);

    const hasEvents = Object.keys(groupedEvents).length > 0;

    // The title is always there, so screen readers keep their place while it loads
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch',
                px: hasEvents ? { xs: 1, sm: 2, md: 4 } : 0,
                pb: 4,
                gap: 6,
            }}
        >
            <Typography variant="h4" component="h1" textAlign="center">Calendario</Typography>

            {!hasEvents && (
                <Box role="status" textAlign="center">
                    {loading ? (
                        <CircularProgress size={24} aria-label="Cargando las actividades" />
                    ) : (
                        <Typography variant="h6" component="p" color="text.secondary">
                            No hay actividades programadas en este momento.
                        </Typography>
                    )}
                </Box>
            )}

            {Object.entries(groupedEvents).map(([year, months]) => (
                <YearSection key={year} year={year} months={months} />
            ))}
        </Box>
    );
};

export default Activities;