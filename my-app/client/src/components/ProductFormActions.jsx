import { Button } from '@mui/material';

const ProductFormActions = ({ selectedId, saving, onSave, onDelete }) => {
    return (
        <>
            <Button
                variant="contained"
                fullWidth
                onClick={onSave}
                disabled={saving}
                sx={{ mt: 2 }}
            >
                {saving ? 'Guardando...' : selectedId === 'new' ? 'Crear producto' : 'Guardar cambios'}
            </Button>

            {selectedId !== 'new' && (
                <Button
                    variant="outlined"
                    color="error"
                    fullWidth
                    onClick={onDelete}
                    sx={{ mt: 1 }}
                >
                    Eliminar producto
                </Button>
            )}
        </>
    );
};

export default ProductFormActions;