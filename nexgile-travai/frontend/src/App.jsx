import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import DashboardLayout from './layouts/DashboardLayout';
import { LoadingSpinner } from './components/UI';

import LoginPage from './pages/LoginPage';
import OverviewPage from './pages/OverviewPage';
import PropertiesPage from './pages/PropertiesPage';
import RoomsPage from './pages/RoomsPage';
import ReservationsPage from './pages/ReservationsPage';
import RevenuePage from './pages/RevenuePage';
import MarketplacePage from './pages/MarketplacePage';
import ConciergePage from './pages/ConciergePage';
import GuestsPage from './pages/GuestsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner label="Verifying session..." /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="properties" element={<ProtectedRoute roles={['admin', 'staff']}><PropertiesPage /></ProtectedRoute>} />
        <Route path="rooms" element={<ProtectedRoute roles={['admin', 'staff']}><RoomsPage /></ProtectedRoute>} />
        <Route path="reservations" element={<ReservationsPage />} />
        <Route path="revenue" element={<ProtectedRoute roles={['admin', 'staff']}><RevenuePage /></ProtectedRoute>} />
        <Route path="marketplace" element={<MarketplacePage />} />
        <Route path="concierge" element={<ConciergePage />} />
        <Route path="guests" element={<ProtectedRoute roles={['admin', 'staff']}><GuestsPage /></ProtectedRoute>} />
        <Route path="analytics" element={<ProtectedRoute roles={['admin', 'staff']}><AnalyticsPage /></ProtectedRoute>} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
