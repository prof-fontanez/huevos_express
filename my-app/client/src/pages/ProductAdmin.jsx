import { useEffect, useState, useCallback } from 'react';
import { usePageTitle } from '../utils/usePageTitle';
import { useAuth } from '../context/AuthContext';
import {
    Card,
    CardContent,
    Typography,
    Grid,
    CircularProgress,
} from '@mui/material';
import { API_BASE_URL } from '../config';
import ProductSelector from '../components/ProductSelector';
import ProductForm from '../components/ProductForm';
import ProductFormActions from '../components/ProductFormActions';

const ProductAdmin = () => {
    const { auth } = useAuth();
    usePageTitle('Administración de productos');

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [selectedId, setSelectedId] = useState('new');
    const [form, setForm] = useState({
        title: '',
        description: '',
        price: '',
        image_url: '',
        has_tooltip: false,
        tooltip_msg: '',
    });

    const getAuthHeaders = useCallback(() => ({
        'Content-Type': 'application/json',
        ...(auth?.token && { Authorization: `Bearer ${auth.token}` }),
    }), [auth?.token]);

    const fetchProducts = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/products`, {
                headers: getAuthHeaders(),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            setProducts(data);
        } catch (err) {
            console.error('Error loading products:', err);
            alert('No se pudieron cargar los productos.');
        } finally {
            setLoading(false);
        }
    }, [getAuthHeaders]);

    useEffect(() => {
        if (auth?.token) {
            fetchProducts();
        }
    }, [auth?.token, fetchProducts]);

    useEffect(() => {
        if (selectedId === 'new') {
            setForm({ title: '', description: '', price: '', image_url: '', has_tooltip: false, tooltip_msg: '' });
        } else {
            const prod = products.find((p) => p.id === selectedId);
            if (prod) {
                setForm({
                    title: prod.title || '',
                    description: prod.description || '',
                    price: prod.price || '',
                    image_url: prod.image_url || '',
                    has_tooltip: prod.has_tooltip || false,
                    tooltip_msg: prod.tooltip_msg || '',
                });
            }
        }
    }, [selectedId, products]);

    const handleInputChange = (field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleSave = async () => {
        setSaving(true);
        const payload = {
            title: form.title,
            description: form.description,
            price: form.price,
            image_url: form.image_url,
            has_tooltip: form.has_tooltip,
            tooltip_msg: form.tooltip_msg,
        };

        try {
            const url = selectedId === 'new'
                ? `${API_BASE_URL}/api/products`
                : `${API_BASE_URL}/api/products/${selectedId}`;
            const method = selectedId === 'new' ? 'POST' : 'PUT';

            const res = await fetch(url, {
                method,
                headers: getAuthHeaders(),
                body: JSON.stringify(payload),
            });

            const result = await res.json();

            if (result.success) {
                alert(selectedId === 'new' ? 'Producto creado.' : 'Producto actualizado.');
                await fetchProducts();
                setSelectedId('new');
                setForm({ title: '', description: '', price: '', image_url: '', has_tooltip: false, tooltip_msg: '' });
            } else {
                alert('No se pudo guardar el producto.');
            }
        } catch (err) {
            console.error('Save error:', err);
            alert('Ocurrió un error al guardar. Intente de nuevo.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (selectedId === 'new') return;
        const confirmDelete = window.confirm('¿Eliminar este producto?');
        if (!confirmDelete) return;

        try {
            const res = await fetch(`${API_BASE_URL}/api/products/${selectedId}`, {
                method: 'DELETE',
                headers: getAuthHeaders(),
            });
            const result = await res.json();
            if (result.success) {
                alert('Producto eliminado.');
                await fetchProducts();
                setSelectedId('new');
                setForm({ title: '', description: '', price: '', image_url: '', has_tooltip: false, tooltip_msg: '' });
            } else {
                alert('No se pudo eliminar el producto.');
            }
        } catch (err) {
            console.error('Delete error:', err);
            alert('Ocurrió un error al eliminar. Intente de nuevo.');
        }
    };

    if (!auth) return null;
    if (!auth?.token || !auth?.isAdmin) {
        return (
            <Grid container justifyContent="center" sx={{ mt: 4 }}>
                <Typography variant="h6" color="error">
                    Acceso denegado: esta página es solo para administradores.
                </Typography>
            </Grid>
        );
    }

    if (loading) return <CircularProgress aria-label="Cargando los productos" />;

    return (
        <Grid container justifyContent="center" sx={{ mt: 3 }}>
            <Grid item xs={12} md={6}>
                <Card>
                    <CardContent>
                        <Typography variant="h5" component="h1" gutterBottom>
                            Administración de productos
                        </Typography>

                        <ProductSelector
                            products={products}
                            selectedId={selectedId}
                            onChange={setSelectedId}
                        />

                        <ProductForm
                            form={form}
                            onChange={handleInputChange}
                        />

                        <ProductFormActions
                            selectedId={selectedId}
                            saving={saving}
                            onSave={handleSave}
                            onDelete={handleDelete}
                        />
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
};

export default ProductAdmin;