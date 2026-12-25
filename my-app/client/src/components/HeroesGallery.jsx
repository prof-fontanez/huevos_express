import { Typography } from '@mui/material';
import Slideshow from './Slideshow';

const itemData = [
    {
        img: './hero/IMG-20250421-WA0010.jpg',
        alt: 'Una mujer y dos hombres con gorra sonríen juntos al aire libre.',
        name: 'Aida, Javier, y Joel',
        description: 'Esposa y cuñados siempre ayudando en todo.',
    },
    {
        img: './hero/20250419_123150.jpg',
        alt: 'Dos hombres posan junto al letrero de Huevos Express PR.',
        name: 'Brent',
        description: 'Amigo y cliente de Cataño',
    },
    {
        img: './hero/IMG-20250415-WA0080.jpg',
        alt: 'Una mujer sonríe junto a una mesa con cartones de huevos. Detrás de ella hay otras tres personas.',
        name: 'Jannette Crespo',
        description: 'Enfermera Escolar JSA',
    },
    {
        img: './hero/IMG-20250415-WA0081.jpg',
        alt: 'Dos hombres sonríen. Uno de ellos carga dos cartones de huevos.',
        name: 'José Colón',
        description: 'Paramédico Estatal, Manatí',
    },
    {
        img: './hero/IMG-20250416-WA0018.jpg',
        alt: 'Dos personas sostienen un cartón de huevos frente a un food truck de comidas criollas.',
        name: 'Moraima',
        description: 'Mother and Son Food Truck',
    },
    {
        img: './hero/IMG-20250419-WA0018.jpg',
        alt: 'Tres personas posan frente al food truck El Spot del Colombiano.',
        name: 'Mayté y César',
        description: 'El Spot del Colombiano',
    },
    {
        img: './hero/IMG-20250423-WA0016.jpg',
        alt: 'Una mujer y dos hombres junto al letrero de Huevos Express PR. Uno de ellos carga un cartón de huevos.',
        name: 'Nicauris Cristian',
        description: 'Amigo comerciante',
    },
    {
        img: './hero/IMG-20250423-WA0021.jpg',
        alt: 'Dos hombres junto al letrero de Huevos Express PR. Uno de ellos carga un cartón de huevos.',
        name: 'Blás Canino',
        description: 'Edificios Públicos, Toa Baja',
    },
    {
        img: './hero/IMG-20250423-WA0022.jpg',
        alt: 'Dos hombres sonríen en una cocina, detrás de una mesa llena de cartones de huevos.',
        name: 'Ismael Colón',
        description: 'Perito Electricista',
    },
    {
        img: './hero/IMG-20250425-WA0011.jpg',
        alt: 'Un hombre y una mujer sostienen un cartón de huevos junto al letrero de Huevos Express PR.',
        name: 'Solmary Rodríguez',
        description: 'Tribunal de Bayamón',
    },
];

const slides = itemData.map(({ img, alt, name, description }) => ({
    image: img,
    alt,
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
