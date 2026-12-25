import { Box, Link, Stack, Typography } from "@mui/material";
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import { BUSINESS } from '../config';

const BusinessAddress = () => {

    return (
        <Box sx={{ mb: 4 }}>
            <Stack
                direction={{ xs: 'column', md: 'row' }}
                alignItems="center"
                justifyContent="center"
            >
                <Stack alignItems="center">
                    <Typography variant="body2" fontWeight={'bold'}>{BUSINESS.name}</Typography>
                    {BUSINESS.address.map((line) => (
                        <Typography key={line} variant="body2">{line}</Typography>
                    ))}
                    <Stack
                        direction={{ xs: 'row' }}
                        spacing={{ xs: 1, sm: 3 }}
                        alignItems="center"
                        justifyContent="center"
                    >
                        <PhoneOutlinedIcon fontSize={'small'} />
                        <Link href="tel:787-922-1754" variant="body2" color={"#FFF8DC"}>
                            <Typography variant="body2" >787-922-1754</Typography>
                        </Link>
                    </Stack>
                </Stack>
            </Stack>
        </Box>
    );
}

export default BusinessAddress;
