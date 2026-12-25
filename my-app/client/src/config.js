export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://huevos-express.onrender.com';
export const IS_DEV = import.meta.env.DEV;

// Shown in the footer of every page
export const BUSINESS = {
    name: 'Huevos Express PR',
    address: ['Carretera 867 Km. 4.2, Ingenio', 'Toa Baja, Puerto Rico 00949'],
};

export const LAST_UPDATE = import.meta.env.LAST_UPDATE; // set in vite.config.js
