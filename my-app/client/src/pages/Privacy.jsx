import { Box, Link, Typography } from '@mui/material';
import { usePageTitle } from '../utils/usePageTitle';

// Keep this true: update it when the site collects something new, or sends data
// to another service.
const sections = [
    {
        title: 'Qué información recibimos',
        text: [
            'Cuando usted hace un pedido, recibimos lo que escribe en la forma: nombre, nombre del negocio (si lo incluye), dirección, teléfono, correo electrónico, los detalles del pedido y su mensaje.',
            'Si paga con ATH Móvil, también guardamos el total, el estado del pago y su número de referencia. No recibimos ni guardamos su contraseña ni los datos de su tarjeta o cuenta.',
        ],
    },
    {
        title: 'Para qué la usamos',
        text: [
            'La usamos para preparar, cobrar y entregar su pedido, confirmárselo por correo electrónico y comunicarnos con usted si hace falta.',
        ],
    },
    {
        title: 'Quién más la recibe',
        text: ['Usamos estos servicios para que la página funcione. Cada uno recibe solo lo que necesita para hacer su parte:'],
        list: [
            'EmailJS envía los correos de los pedidos.',
            'ATH Móvil procesa los pagos.',
            'Telegram avisa al negocio sobre los pedidos. Solo recibe su nombre, teléfono y correo electrónico si hubo un problema con su pedido y tenemos que comunicarnos con usted.',
            'Vercel, Render y Kamatera alojan la página, el servidor y la base de datos.',
            'Google muestra el mapa y las reseñas, y mide las visitas y los anuncios.',
        ],
    },
    {
        title: 'Cookies y medición',
        text: [
            'La página usa etiquetas de Google que pueden guardar cookies en su navegador para saber cuántas personas la visitan y si llegaron por un anuncio. Puede borrarlas o bloquearlas en su navegador y seguir haciendo pedidos.',
            'Mientras espera la confirmación de un pago con ATH Móvil, su navegador guarda el pedido para no perderlo si la página se recarga. Se borra al terminar o al cerrar la pestaña.',
        ],
    },
    {
        title: 'Dónde y por cuánto tiempo la guardamos',
        text: [
            'Los pedidos se guardan en nuestra base de datos. A los 90 días borramos de ella su nombre, negocio, dirección, teléfono, correo electrónico y mensaje. Solo conservamos lo que se pidió, el total, las fechas, el estado del pago y, si pagó con ATH Móvil, sus números de referencia.',
            'También guardamos copias de seguridad cifradas de la base de datos en Google Drive. Cada copia se borra a los 30 días, así que sus datos pueden seguir en ellas hasta un mes más.',
            'Todos los pedidos también nos llegan por correo electrónico. Conservamos esos correos, y los avisos de Telegram sobre pedidos con problemas, mientras los necesitemos para atenderle y para los registros del negocio.',
        ],
    },
    {
        title: 'Sus opciones',
        text: [
            'Puede pedirnos una copia de su información, que la corrijamos o que la borremos. Es posible que tengamos que conservar algunos datos de ventas para fines contributivos.',
        ],
    },
];

const Privacy = () => {
    usePageTitle('Política de privacidad');

    return (
        <Box sx={{ maxWidth: 720, mx: 'auto', px: { xs: 0, sm: 2 }, pb: 4 }}>
            <Typography variant="h4" component="h1" textAlign="center" sx={{ mb: 1 }}>
                Política de privacidad
            </Typography>
            <Typography variant="body2" textAlign="center" sx={{ mb: 4 }}>
                Vigente desde el 1 de enero de 2027
            </Typography>

            {sections.map(({ title, text, list }) => (
                <Box key={title} component="section" sx={{ mb: 3 }}>
                    <Typography variant="h6" component="h2" sx={{ mb: 1 }}>{title}</Typography>
                    {text.map((paragraph) => (
                        <Typography key={paragraph} sx={{ mb: 1 }}>{paragraph}</Typography>
                    ))}
                    {list && (
                        <Box component="ul" sx={{ mt: 0, pl: 3 }}>
                            {list.map((item) => <Typography key={item} component="li">{item}</Typography>)}
                        </Box>
                    )}
                </Box>
            ))}

            <Box component="section">
                <Typography variant="h6" component="h2" sx={{ mb: 1 }}>Contacto</Typography>
                <Typography>
                    Para preguntas o solicitudes sobre su información, llámenos al{' '}
                    <Link href="tel:787-922-1754">787-922-1754</Link>.
                </Typography>
            </Box>
        </Box>
    );
};

export default Privacy;
