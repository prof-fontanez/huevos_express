import { Box } from "@mui/material";
import HeroesGallery from "../components/HeroesGallery";
import { usePageTitle } from '../utils/usePageTitle';

const MyHeroes = () => {
    usePageTitle('Mis Héroes');

    return (
        <Box
            sx={{
                maxWidth: '1200px',
                margin: '0 auto',
                p: 2,
            }}
        >
            <HeroesGallery />
        </Box>
    );
}

export default MyHeroes;