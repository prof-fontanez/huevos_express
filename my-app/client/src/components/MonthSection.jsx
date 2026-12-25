import { Box, Typography } from '@mui/material';
import EventCard from './EventCard';

const MonthSection = ({ monthData }) => {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Typography
                variant="h6"
                component="h3"
                sx={{
                    fontWeight: 600,
                    px: 2,
                    color: 'text.secondary'
                }}
            >
                {monthData.name}
            </Typography>
            <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 3, m: 0, p: 0, listStyle: 'none' }}>
                {monthData.events.map((event, idx) => (
                    <EventCard key={idx} event={event} />
                ))}
            </Box>
        </Box>
    );
};

export default MonthSection;