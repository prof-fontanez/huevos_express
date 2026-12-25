import { Box } from '@mui/material';
import HomeHero from '../components/HomeHero';
import HistoryGallery from '../components/HistoryGallery';

const Home = () => (
    <Box sx={{ maxWidth: '1200px', margin: '0 auto', px: { xs: 0, md: 2 } }}>
        <HomeHero />
        <HistoryGallery />
    </Box>
);

export default Home;
