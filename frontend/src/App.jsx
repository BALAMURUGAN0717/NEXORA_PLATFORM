import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/common/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import MainLayout from './layouts/MainLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import ForgotPasswordPage from './pages/authentication/ForgotPasswordPage';
import LoginPage from './pages/authentication/LoginPage';
import RegisterPage from './pages/authentication/RegisterPage';
import ResetPasswordPage from './pages/authentication/ResetPasswordPage';
import BookingWorkflowPage from './pages/booking/BookingWorkflowPage';
import CustomerDashboard from './pages/customer/CustomerDashboard';
import DeliveryTrackingPage from './pages/delivery/DeliveryTrackingPage';
import HomePage from './pages/home/HomePage';
import HowItWorksPage from './pages/intro/HowItWorksPage';
import IntroPage from './pages/intro/IntroPage';
import ProviderDashboard from './pages/provider/ProviderDashboard';
import CategoryModulePage from './pages/services/CategoryModulePage';
import ServiceDetailPage from './pages/services/ServiceDetailPage';
import ServicesCatalogPage from './pages/services/ServicesCatalogPage';
import SupportPage from './pages/support/SupportPage';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Phase 2 & 3: New 3D Introduction Page is the entry page */}
              <Route path="/" element={<MainLayout><IntroPage /></MainLayout>} />
              <Route path="/how-it-works" element={<MainLayout><HowItWorksPage /></MainLayout>} />
              <Route path="/home" element={<MainLayout><HomePage /></MainLayout>} />

              <Route path="/services" element={<MainLayout><ServicesCatalogPage /></MainLayout>} />
              <Route path="/services/:slug" element={<MainLayout><ServiceDetailPage /></MainLayout>} />
              <Route path="/category/:slug" element={<MainLayout><CategoryModulePage /></MainLayout>} />
              <Route
                path="/book/:slug"
                element={
                  <ProtectedRoute allowedRoles={['customer', 'admin']}>
                    <MainLayout><BookingWorkflowPage /></MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route path="/delivery/track" element={<MainLayout><DeliveryTrackingPage /></MainLayout>} />
              <Route path="/support" element={<MainLayout><SupportPage /></MainLayout>} />

              <Route path="/login" element={<MainLayout><LoginPage /></MainLayout>} />
              <Route path="/register" element={<MainLayout><RegisterPage mode="customer" /></MainLayout>} />
              <Route path="/register/provider" element={<MainLayout><RegisterPage mode="provider" /></MainLayout>} />
              <Route path="/forgot-password" element={<MainLayout><ForgotPasswordPage /></MainLayout>} />
              <Route path="/reset-password" element={<MainLayout><ResetPasswordPage /></MainLayout>} />

              <Route
                path="/customer/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['customer']}>
                    <CustomerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/provider/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['provider']}>
                    <ProviderDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
