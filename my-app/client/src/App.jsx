import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import { useAuth } from './context/AuthContext';
import { lazyWithReload } from './utils/lazyWithReload';

// The homepage comes with the app. The others load when someone visits them.
const loadActivities = () => import('./pages/Activities');
const loadMyHeroes = () => import('./pages/MyHeroes');
const loadProduct = () => import('./pages/Product');
const Activities = lazyWithReload(loadActivities);
const MyHeroes = lazyWithReload(loadMyHeroes);
const MyHistory = lazyWithReload(() => import('./pages/MyHistory'));
const NotFound = lazyWithReload(() => import('./pages/NotFound'));
const Privacy = lazyWithReload(() => import('./pages/Privacy'));
const Product = lazyWithReload(loadProduct);
const ProductAdmin = lazyWithReload(() => import('./pages/ProductAdmin'));

// Once the page is ready, gets what visitors open next, so that it opens at once
const PRELOAD = [loadProduct, () => import('./components/OrderFormDialog'), loadActivities, loadMyHeroes];
const PRELOAD_DELAY_MS = 4000;

function App() {

  const { auth } = useAuth();

  useEffect(() => {
    const timer = setTimeout(() => {
      // If one fails, it is asked for again when it is needed
      PRELOAD.forEach((load) => load().catch(() => {}));
    }, PRELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <ErrorBoundary>
      <Routes>
        <Route element={<Layout />}>
          <Route
            path="/admin/products"
            element={
              auth.isAdmin ? <ProductAdmin /> : <Navigate to="/" replace />
            } />
          <Route path='/calendar' element={<Activities />} />
          {/* Old address, still in Google's copy of the sitemap */}
          <Route path="/activities" element={<Navigate to="/calendar" replace />} />
          <Route path="/heroes" element={<MyHeroes />} />
          <Route path="/product" element={<Product />} />
          <Route path="/history" element={<MyHistory />} />
          <Route path="/" element={<Home />} />
          <Route path="/privacidad" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}

export default App;
