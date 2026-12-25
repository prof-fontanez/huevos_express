import { Typography } from '@mui/material';
import Slideshow from './Slideshow';

const sections = [
    {
        id: 1,
        imageUrl: './history/IMG-20250414-WA0061.jpg',
        alt: 'Un paramédico con uniforme, de espaldas, camina junto a un niño pequeño que lleva una camiseta de Clemente con el número 21.',
        text: 'Después de más de 30 años como servidor público, entrego mi uniforme de paramédico y me retiro el 31 de marzo de 2025.',
    },
    {
        id: 2,
        imageUrl: './history/IMG-20250414-WA0063.jpg',
        alt: 'Un paramédico sonríe dentro de una ambulancia con un bebé recién nacido en los brazos.',
        text: 'En esos 30 años serví a muchas personas. Hasta tuve la dicha de asistir un parto en la ambulancia.',
    },
    {
        id: 3,
        imageUrl: './history/IMG-20250413-WA0050.jpg',
        alt: 'Dibujo de una gallina junto a un nido con huevos.',
        text: 'A par de meses de mi retiro, se me ocurre una idea para seguir sirviendo a mi gente: vender algún tipo de alimento.',
    },
    {
        id: 4,
        imageUrl: './history/IMG-20250413-WA0055.jpg',
        alt: 'Cartones llenos de huevos sobre una mesa, al lado de la carretera.',
        text: 'Como el desayuno es la comida más importante del día, decidí por vender huevos frescos del país.',
    },
    {
        id: 5,
        imageUrl: './history/IMG-20250414-WA0066.jpg',
        alt: 'Un carro debajo de un puente, con un letrero en el techo que dice: Se venden huevos, 787-922-1754.',
        text: 'Buscando lugar donde vender, traté bajo el puente de Sabana Seca primero.',
    },
    {
        id: 6,
        imageUrl: './history/IMG-20250414-WA0073.jpg',
        alt: 'Un hombre debajo de un árbol, con un cartón de huevos en la mano.',
        text: 'Luego traté frente a la pista de Higuillar en Dorado donde me ejercité corriendo por muchos años, pero no se me dió la suerte.',
    },
    {
        id: 7,
        imageUrl: './history/IMG-20250414-WA0069.jpg',
        alt: 'Letrero con huevos apilados en forma de pirámide que dice: Se venden huevos, 787-922-1754.',
        text: 'Compré mi primer letrero para el carro.',
    },
    {
        id: 8,
        imageUrl: './history/IMG-20250414-WA0074.jpg',
        alt: 'Publicación de Facebook con la foto de una caja de huevos. Dice: cartón de 30 huevos a 20 dólares.',
        text: 'Hasta traté vendiendo en Facebook.',
    },
    {
        id: 9,
        imageUrl: './history/IMG-20250414-WA0065.jpg',
        alt: 'Una mesa con cartones de huevos y un carro con un letrero, a la orilla de la carretera.',
        text: 'Luego me moví donde estoy actualmente en la carretera 867 en el Barrio Ingenio de Toa Baja.',
    },
    {
        id: 10,
        imageUrl: './history/IMG-20250414-WA0081.jpg',
        alt: 'Letrero de Huevos Express PR con el dibujo de una gallina que carga un cartón de huevos y el teléfono 787-922-1754.',
        text: 'Y al parecer, aquí me quiere Papito Dios para seguir sirviendo a la comunidad. ¡Aquí los esperamos!',
    },
];

const slides = sections.map(({ imageUrl, alt, text }) => ({
    image: imageUrl,
    alt,
    caption: <Typography variant="body1" sx={{ color: '#ffffff' }}>{text}</Typography>,
}));

const HistoryGallery = ({ titleTag }) => (
    <Slideshow
        title="Mi Historia"
        titleTag={titleTag}
        slides={slides}
        duration={5000}
        imageSx={{ maxHeight: 400, borderRadius: 2 }}
        captionSx={{ p: 2, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 }}
    />
);

export default HistoryGallery;
