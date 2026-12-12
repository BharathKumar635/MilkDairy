import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import DoctorsPage from './pages/DoctorsPage.jsx';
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
          <Route path="/doctors" element={<DoctorsPage />} />
          <Route path="/medicines" element={<MedicinesPage />} />
          <Route path="/feed-products" element={<FeedProductsPage />} />
          <Route path="/updates" element={<UpdatesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
