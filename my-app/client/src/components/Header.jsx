import { Suspense, useState } from 'react';
import { AppBar, Box, Button, Toolbar, Typography } from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { lazyWithReload } from '../utils/lazyWithReload';

const LoginDialog = lazyWithReload(() => import('./LoginDialog')); // only for administrators

const Header = () => {
    const { auth, logout } = useAuth();
    const [loginOpen, setLoginOpen] = useState(false);
    const [loginNeeded, setLoginNeeded] = useState(false);

    const openLogin = () => {
        setLoginNeeded(true);
        setLoginOpen(true);
    };

    return (
        <>
            <AppBar position="static" color="primary">
                <Toolbar sx={{ justifyContent: 'space-between', py: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
                        <Box
                            component="img"
                            src="/logo3_small.webp"
                            alt=""
                            sx={{
                                height: 32,
                                width: 32,
                                marginRight: 1,
                            }}
                        />
                        <Typography
                            variant="h6"
                            component="p"
                            sx={{
                                fontSize: {
                                    xs: '1rem',
                                    sm: '1.25rem',
                                },
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                marginRight: 1,
                            }}
                        >
                            Huevos Express PR
                        </Typography>
                        <Box
                            component="img"
                            src="/pr_flag_small.webp"
                            alt="Bandera de Puerto Rico"
                            sx={{
                                height: 32,
                                width: 32,
                            }}
                        />
                    </Box>

                    {/* Login Button or Logout + Username */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                        {auth.token ? (
                            <>
                                <Typography sx={{ whiteSpace: 'nowrap', color: 'inherit', display: { xs: 'none', sm: 'block' } }}>
                                    Hola, {auth.username}
                                </Typography>
                                <Button color="inherit" onClick={logout}>
                                    Cerrar sesión
                                </Button>
                            </>
                        ) : (
                            <Button color="inherit" onClick={openLogin}>
                                Iniciar sesión
                            </Button>
                        )}

                    </Box>

                </Toolbar>
            </AppBar>

            {loginNeeded && (
                <Suspense fallback={null}>
                    <LoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
                </Suspense>
            )}
        </>
    );
};

export default Header;
