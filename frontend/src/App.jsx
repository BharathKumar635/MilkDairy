import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import MilkProductsPage from './pages/MilkProductsPage.jsx';
import MedicinesPage from './pages/MedicinesPage.jsx';
import FeedProductsPage from './pages/FeedProductsPage.jsx';
import UpdatesPage from './pages/UpdatesPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/milk-products" element={<MilkProductsPage />} />
          <Route path="/medicines" element={<MedicinesPage />} />
          <Route path="/cow-products" element={<FeedProductsPage />} />
          <Route path="/feed-products" element={<FeedProductsPage />} />
          <Route path="/updates" element={<UpdatesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
