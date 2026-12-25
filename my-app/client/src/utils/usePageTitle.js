import { useEffect } from 'react';
import { BUSINESS } from '../config';

// Sets the title of the browser tab, such as "Productos | Huevos Express PR".
// Without a title, it is only the name of the business.
export const usePageTitle = (title) => {
    useEffect(() => {
        document.title = title ? `${title} | ${BUSINESS.name}` : BUSINESS.name;
    }, [title]);
};
