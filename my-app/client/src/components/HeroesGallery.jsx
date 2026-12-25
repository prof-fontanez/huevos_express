import { Typography } from '@mui/material';
import Slideshow from './Slideshow';

const itemData = [
    {
        img: './hero/IMG-20250421-WA0010.jpg',
        name: 'Aida, Javier, y Joel',
        description: 'Esposa y cuñados siempre ayudando en todo.',
    },
    {
        img: './hero/20250419_123150.jpg',
        name: 'Brent',
        description: 'Amigo y cliente de Cataño',
    },
    {
        img: './hero/IMG-20250415-WA0080.jpg',
        name: 'Jannette Crespo',
        description: 'Enfermera Escolar JSA',
    },
    {
        img: './hero/IMG-20250415-WA0081.jpg',
        name: 'José Colón',
        description: 'Paramédico Estatal, Manatí',
    },
    {
        img: './hero/IMG-20250416-WA0018.jpg',
        name: 'Moraima',
        description: 'Mother and Son Food Truck',
    },
    {
        img: './hero/IMG-20250419-WA0018.jpg',
        name: 'Mayté y César',
        description: 'El Spot del Colombiano',
    },
    {
        img: './hero/IMG-20250423-WA0016.jpg',
        name: 'Nicauris Cristian',
        description: 'Amigo comerciante',
    },
    {
        img: './hero/IMG-20250423-WA0021.jpg',
        name: 'Blás Canino',
        description: 'Edificios Públicos, Toa Baja',
    },
    {
        img: './hero/IMG-20250423-WA0022.jpg',
        name: 'Ismael Colón',
        description: 'Perito Electricista',
    },
    {
        img: './hero/IMG-20250425-WA0011.jpg',
        name: 'Solmary Rodríguez',
        description: 'Tribunal de Bayamón',
    },
];

const slides = itemData.map(({ img, name, description }) => ({
    image: img,
    alt: name,
    caption: (
        <>
            <Typography
                variant="body1"
                sx={{
                    color: '#ffffff',
                    fontWeight: 'bold',
                    fontSize: { xs: '0.9rem', sm: '1rem', md: '1.25rem' },
                }}
            >
                {name}
            </Typography>
            <Typography
                variant="body2"
                sx={{ color: '#eeeeee', fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' } }}
            >
                {description}
            </Typography>
        </>
    ),
}));

const HeroesGallery = () => (
    <Slideshow
        title="Mis Héroes"
        intro="Que sirva esta página como tributo a aquellos que me dieron la mano y siguen ayudándome a realizar ese sueño. Con ustedes, mis héroes."
        slides={slides}
        duration={3000}
        frameSx={{ height: { xs: 300, sm: 400, md: 500 } }}
        imageSx={{ height: '100%', objectPosition: 'center top' }}
        captionSx={{ p: { xs: 1.5, sm: 2, md: 3 } }}
    />
);

export default HeroesGallery;
