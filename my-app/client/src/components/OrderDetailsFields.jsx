import {
    Box,
    FormControl,
    FormControlLabel,
    FormLabel,
    IconButton,
    InputLabel,
    MenuItem,
    Radio,
    RadioGroup,
    Select,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { QUANTITIES } from '../utils/order';

const PRIORITY_HELP = 'Baja: 3 a 5 días hábiles. Normal: 2 a 3 días hábiles. Alta: 1 día hábil.';

// What is ordered, how soon, and a message
const OrderDetailsFields = ({ order, highPriorityPrice, onChange }) => (
    <>
        <Box display="flex" gap={2} marginY={1}>
            <FormControl fullWidth margin="dense">
                <InputLabel id="qty-label">Cantidad</InputLabel>
                <Select labelId="qty-label" name="qty" value={order.qty} onChange={onChange} label="Cantidad" required>
                    {QUANTITIES[order.type].map((qty) => <MenuItem key={qty} value={qty}>{qty}</MenuItem>)}
                </Select>
            </FormControl>
            <FormControl fullWidth margin="dense">
                <InputLabel id="type-label">Tipo</InputLabel>
                <Select labelId="type-label" name="type" value={order.type} onChange={onChange} label="Tipo" required>
                    <MenuItem value="Caja">Caja</MenuItem>
                    <MenuItem value="Platos">Platos</MenuItem>
                </Select>
            </FormControl>
        </Box>
        <Typography variant="caption" component="p">
            1 plato = 30 huevos · 1 caja = 12 platos
        </Typography>
        <FormControl margin="normal">
            <FormControl component="fieldset">
                <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                    <FormLabel id="priority-label" component="legend">Prioridad</FormLabel>
                    <Tooltip
                        title={PRIORITY_HELP}
                        enterTouchDelay={0}
                        leaveTouchDelay={3000} // Stays open briefly
                        disableInteractive
                    >
                        <IconButton aria-label={`más información: ${PRIORITY_HELP}`} size="small">
                            <InfoOutlinedIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Stack>

                <RadioGroup
                    row
                    aria-labelledby="priority-label"
                    name="priority"
                    value={order.priority}
                    onChange={onChange}
                    required
                >
                    <FormControlLabel value="baja" control={<Radio />} label="Baja" />
                    <FormControlLabel value="normal" control={<Radio />} label="Normal" />
                    <FormControlLabel value="alta" control={<Radio />} label="Alta" />
                </RadioGroup>
                {highPriorityPrice && (
                    <Typography variant="body2">
                        Prioridad alta: cargo adicional de ${highPriorityPrice.toFixed(2)}
                    </Typography>
                )}
            </FormControl>
        </FormControl>
        <TextField
            label="Mensaje (opcional)"
            name="message"
            fullWidth
            margin="dense"
            value={order.message}
            onChange={onChange}
            multiline
            rows={2}
        />
    </>
);

export default OrderDetailsFields;
