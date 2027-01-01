import { Suspense, useEffect, useRef } from 'react';
import { Box, GlobalStyles, Link } from '@mui/material';
import Header from "./Header";
import Footer from "./Footer";
import Ticker from "./Ticker";
import { Outlet, useLocation } from "react-router-dom";
import PageTabs from "./PageTabs";

// Changing pages does not reload the site, so screen readers would not notice.
// This moves them to the title of the new page, as a normal page load would.
const useFocusOnPageChange = (mainRef) => {
    const { pathname } = useLocation();
    const lastPathRef = useRef(pathname);

    useEffect(() => {
        if (lastPathRef.current === pathname) return;
        lastPathRef.current = pathname;
        const target = mainRef.current.querySelector('h1') ?? mainRef.current;
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        window.scrollTo(0, 0);
    }, [pathname, mainRef]);
};

const Layout = () => {
    const mainRef = useRef(null);
    useFocusOnPageChange(mainRef);

    return (
        <>
            <GlobalStyles styles={{
                html: { overflowY: 'scroll' },
                body: { overflowX: 'hidden' },
                'main:focus, h1:focus': { outline: 'none' },
            }} />

            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: '100vh',
                    overflowX: 'hidden',
                    bgcolor: 'background.default'
                }}
            >
                {/* First stop for the keyboard. Only visible then */}
                <Link
                    href="#contenido"
                    onClick={(e) => {
                        e.preventDefault();
                        mainRef.current.focus();
                    }}
                    sx={{
                        position: 'fixed',
                        top: 8,
                        left: 8,
                        zIndex: 'tooltip',
                        px: 2,
                        py: 1,
                        borderRadius: 1,
                        bgcolor: 'background.default',
                        color: 'text.primary',
                        transform: 'translateY(-200%)',
                        '&:focus': { transform: 'none' },
                    }}
                >
                    Saltar al contenido
                </Link>

                {/* The ticker display announcements */}
                <Ticker />

                {/* Header gets the hamburger click handler */}
                <Header />

                <Box sx={{
                    px: 2,
                    boxShadow: 1,
                    zIndex: 1,
                }}>
                    <PageTabs />
                </Box>

                <Box
                    ref={mainRef}
                    component="main"
                    id="contenido"
                    tabIndex={-1}
                    sx={{
                        flexGrow: 1,
                        px: 2,
                        py: 4,
                        overflowX: 'hidden',
                        transition: 'transform 0.3s ease',
                        bgcolor: 'background.default',
                    }}
                >
                    {/* Full height, so that the footer does not jump */}
                    <Suspense fallback={<Box sx={{ minHeight: '100vh' }} />}>
                        <Outlet />
                    </Suspense>
                </Box>

                <Footer />
            </Box>
        </>
    );
};

export default Layout;
