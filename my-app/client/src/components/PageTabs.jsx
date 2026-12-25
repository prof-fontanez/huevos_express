import { useEffect, useRef } from 'react';
import { Box, ButtonBase } from '@mui/material';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const basePages = [
    { label: 'Inicio', path: '/' },
    { label: 'Producto', path: '/product' },
    { label: 'Héroes', path: '/heroes' },
    { label: 'Calendario', path: '/calendar' },
];

const adminPage = { label: 'Admin', path: '/admin/products' };

// Looks like tabs, but each one is a link to a page. NavLink adds
// aria-current="page", so screen readers say which page is open.
const PageLink = ({ path, label }) => {
    const ref = useRef(null);

    return (
        <ButtonBase
            ref={ref}
            component={NavLink}
            to={path}
            end
            // On a phone, the menu can be wider than the screen
            onFocus={() => ref.current.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
            sx={{
                flexShrink: 0,
                minWidth: 90,
                minHeight: 48,
                px: 2,
                typography: 'button',
                lineHeight: 1.25,
                color: 'primary.main',
                borderBottom: '2px solid transparent',
                '&.active': { borderBottomColor: 'primary.main' },
            }}
        >
            {label}
        </ButtonBase>
    );
};

const PageTabs = () => {
    const { auth } = useAuth();
    const navRef = useRef(null);
    const pages = auth.isAdmin ? [...basePages, adminPage] : basePages;

    // Keeps the open page in view when the menu is wider than the screen
    useEffect(() => {
        const current = navRef.current.querySelector('[aria-current="page"]');
        if (current) navRef.current.scrollLeft = current.offsetLeft - 16;
    });

    return (
        <Box
            ref={navRef}
            component="nav"
            aria-label="Principal"
            sx={{ position: 'relative', display: 'flex', overflowX: 'auto', scrollbarWidth: 'none' }}
        >
            {pages.map((page) => <PageLink key={page.path} {...page} />)}
        </Box>
    );
};

export default PageTabs;
