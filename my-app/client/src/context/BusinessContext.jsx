import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { API_BASE_URL } from '../config';

const BusinessContext = createContext(null);

export const BusinessProvider = ({ children }) => {
    const [requested, setRequested] = useState(false);
    const [businessHours, setBusinessHours] = useState([]);
    const [coordinates, setCoordinates] = useState(null);
    const [reviews, setReviews] = useState([]);
    const [rating, setRating] = useState(null);
    const [totalReviews, setTotalReviews] = useState(0);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    const request = useCallback(() => setRequested(true), []);

    // Each call costs money, so it waits until a component needs the data, and
    // then runs once per visit.
    useEffect(() => {
        if (!requested) return;
        fetch(`${API_BASE_URL}/business`)
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error(response.status))))
            .then((data) => {
                if (data.businessHours) setBusinessHours(data.businessHours);
                if (data.coordinates) setCoordinates(data.coordinates);
                if (data.reviews) setReviews(data.reviews);
                if (data.rating) setRating(data.rating);
                if (data.totalReviews) setTotalReviews(data.totalReviews);
            })
            .catch((error) => {
                console.error('Error fetching business data:', error);
                setError('Failed to fetch data from business route');
            })
            .finally(() => setLoading(false));
    }, [requested]);

    return (
        <BusinessContext.Provider value={{
            businessHours,
            coordinates,
            reviews,
            rating,
            totalReviews,
            error,
            loading,
            request
        }}>
            {children}
        </BusinessContext.Provider>
    );
};

export const useBusiness = () => {
    const { request, ...business } = useContext(BusinessContext);
    useEffect(request, [request]);
    return business;
};