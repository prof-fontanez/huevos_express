import { Box } from '@mui/material';
import { visuallyHidden } from '@mui/utils';

// Only for screen readers, inside links that open another window
const NewWindowNote = () => (
    <Box component="span" sx={visuallyHidden}> (abre en una ventana nueva)</Box>
);

export default NewWindowNote;
