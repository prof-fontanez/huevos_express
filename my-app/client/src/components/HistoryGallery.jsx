import { Typography } from '@mui/material';
import Slideshow from './Slideshow';

const sections = [
    {
        id: 1,
        imageUrl: './history/IMG-20250414-WA0061.jpg',
        text: 'Después de más de 30 años como servidor público, entrego mi uniforme de paramédico y me retiro el 31 de marzo de 2025.',
    },
    {
        id: 2,
        imageUrl: './history/IMG-20250414-WA0063.jpg',
        text: 'En esos 30 años serví a muchas personas. Hasta tuve la dicha de asistir un parto en la ambulancia.',
    },
    {
        id: 3,
        imageUrl: './history/IMG-20250413-WA0050.jpg',
        text: 'A par de meses de mi retiro, se me ocurre una idea para seguir sirviendo a mi gente: vender algún tipo de alimento.',
    },
    {
        id: 4,
        imageUrl: './history/IMG-20250413-WA0055.jpg',
        text: 'Como el desayuno es la comida más importante del día, decidí por vender huevos frescos del país.',
    },
    {
        id: 5,
        imageUrl: './history/IMG-20250414-WA0066.jpg',
        text: 'Buscando lugar donde vender, traté bajo el puente de Sabana Seca primero.',
    },
    {
        id: 6,
        imageUrl: './history/IMG-20250414-WA0073.jpg',
        text: 'Luego traté frente a la pista de Higuillar en Dorado donde me ejercité corriendo por muchos años, pero no se me dió la suerte.',
    },
    {
        id: 7,
        imageUrl: './history/IMG-20250414-WA0069.jpg',
        text: 'Compré mi primer letrero para el carro.',
    },
    {
        id: 8,
        imageUrl: './history/IMG-20250414-WA0074.jpg',
        text: 'Hasta traté vendiendo en Facebook.',
    },
    {
        id: 9,
        imageUrl: './history/IMG-20250414-WA0065.jpg',
        text: 'Luego me moví donde estoy actualmente en la carretera 867 en el Barrio Ingenio de Toa Baja.',
    },
    {
        id: 10,
        imageUrl: './history/IMG-20250414-WA0081.jpg',
        text: 'Y al parecer, aquí me quiere Papito Dios para seguir sirviendo a la comunidad. ¡Aquí los esperamos!',
    },
];

const slides = sections.map(({ id, imageUrl, text }) => ({
    image: imageUrl,
    alt: `Foto ${id} de Mi Historia`,
    caption: <Typography variant="body1" sx={{ color: '#ffffff' }}>{text}</Typography>,
}));

const HistoryGallery = () => (
    <Slideshow
        title="Mi Historia"
        slides={slides}
        duration={5000}
        imageSx={{ maxHeight: 400, borderRadius: 2 }}
        captionSx={{ p: 2, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 }}
    />
);

export default HistoryGallery;
