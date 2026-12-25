import { useMediaQuery } from '@mui/material';

// True when the visitor asked the device for less movement.
export const useReducedMotion = () =>
    useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true });
