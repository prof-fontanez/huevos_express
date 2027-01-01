import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { createTheme, ThemeProvider } from '@mui/material';
import { esES } from '@mui/material/locale';
import './index.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import '@fontsource/roboto/latin-300.css';
import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/roboto/latin-700.css';
import { BusinessProvider } from './context/BusinessContext';

const theme = createTheme({
  palette: {
    primary: {
      main: '#A0522D', // Saddle Brown - hen wings
      contrastText: '#FFF8DC', // Cornsilk for text contrast
    },
    secondary: {
      main: '#E97451', // Soft Orange - feathers & comb
      contrastText: '#FFF8DC',
    },
    background: {
      default: '#FFF8DC', // Cornsilk - soft background
      paper: '#D2B48C',   // Tan - paper cards, modals
    },
    text: {
      primary: '#3B2F2F', // Dark brown - main text
      secondary: '#A0522D', // Slightly lighter brown
    },
    warning: {
      main: '#F4C430', // Golden Yellow - accent
    },
  },
  components: {
    // Two rings, so that the focus shows on light and dark backgrounds
    MuiButtonBase: {
      styleOverrides: {
        root: {
          '&.Mui-focusVisible': { outline: '3px solid #3B2F2F', outlineOffset: -1, boxShadow: '0 0 0 5px #FFF8DC' },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: ({ theme }) => ({
          // The main brown is hard to read on the tan background
          '& .MuiButton-text, & .MuiInputLabel-root.Mui-focused': { color: theme.palette.text.primary },
        }),
      },
    },
  },
  typography: {
    fontFamily: 'Roboto, Arial, sans-serif',
    h1: {
      fontWeight: 700,
      color: '#3B2F2F',
    },
    body1: {
      color: '#3B2F2F',
    },
  },
}, esES); // Spanish labels for screen readers, such as the star ratings

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <BrowserRouter>
        <AuthProvider>
          <BusinessProvider>
            <App />
          </BusinessProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
