import { Box } from '@mui/material';
import HomeHero from '../components/HomeHero';
import HistoryGallery from '../components/HistoryGallery';
import { usePageTitle } from '../utils/usePageTitle';

const Home = () => {
    usePageTitle();

    return (
        <Box sx={{ maxWidth: '1200px', margin: '0 auto', px: { xs: 0, md: 2 } }}>
            <HomeHero />
            <HistoryGallery titleTag="h2" />
        </Box>
    );
};

export default Home;
