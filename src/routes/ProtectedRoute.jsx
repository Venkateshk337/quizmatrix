// Protected Route Component
// Ensures only authenticated admins can access protected routes
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PageLoader from '../components/shared/PageLoader';

const ProtectedRoute = ({ children }) => {
  const { currentUser, isAdmin, loading } = useAuth();

  // Show accessible loading state while checking authentication
  if (loading) {
    return (
      <PageLoader
        label="Verifying admin access"
        hint="Checking your administrator permissions before opening the panel."
        steps={['Confirming your session…', 'Loading admin profile…']}
      />
    );
  }

  // Redirect to login if not authenticated at all
  if (!currentUser) {
    return <Navigate to="/admin/login" replace />;
  }

  // Redirect to unauthorized if logged in but not an admin
  if (!isAdmin) {
    return <Navigate to="/unauthorized" replace />;
  }

  // Render children if authenticated
  return children;
};

export default ProtectedRoute;
