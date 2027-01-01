import { useState } from 'react';
import {
    AppBar,
    Toolbar,
    Typography,
    Box,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    TextField,
    DialogActions,
    Alert,
} from '@mui/material';
import { useAuth } from '../context/AuthContext'; // Adjust path if needed
import { API_BASE_URL } from '../config';

// The server answers in English, so the wording for visitors is here
const LOGIN_ERRORS = {
    400: 'Escriba el usuario y la contraseña.',
    401: 'Usuario o contraseña incorrectos.',
    429: 'Demasiados intentos. Espere unos minutos e intente de nuevo.',
};

const LoginDialog = ({ open, onClose }) => {
    const { login } = useAuth();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });
            const data = await res.json();
            if (data.success) {
                login(data);
                setUsername('');
                setPassword('');
                onClose();
            } else {
                setError(LOGIN_ERRORS[res.status] ?? 'No se pudo iniciar sesión. Intente de nuevo.');
            }
        } catch {
            setError('Error de conexión. Intente de nuevo.');
        }
    };

    return (
        <Dialog open={open} onClose={onClose}>
            <form onSubmit={handleSubmit} noValidate>
                <DialogTitle>Iniciar sesión</DialogTitle>
                <DialogContent>
                    {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                    <TextField
                        autoFocus
                        margin="dense"
                        label="Usuario"
                        autoComplete="username"
                        fullWidth
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                    />
                    <TextField
                        margin="dense"
                        label="Contraseña"
                        autoComplete="current-password"
                        type="password"
                        fullWidth
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>Cancelar</Button>
                    <Button variant="contained" type="submit">Iniciar sesión</Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

const Header = () => {
    const { auth, logout } = useAuth();
    const [loginOpen, setLoginOpen] = useState(false);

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
                            <Button color="inherit" onClick={() => setLoginOpen(true)}>
                                Iniciar sesión
                            </Button>
                        )}

                    </Box>

                </Toolbar>
            </AppBar>

            {/* Login Dialog */}
            <LoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
        </>
    );
};

export default Header;
