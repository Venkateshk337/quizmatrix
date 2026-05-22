import React from 'react';
import { Navigate } from 'react-router-dom';
import PageLoader from '../components/shared/PageLoader';
import { useAuth } from '../context/AuthContext';

const StudentProtectedRoute = ({ children }) => {
  const { currentUser, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <PageLoader
        label="Preparing your student area"
        hint="Checking your login and loading account details."
        steps={['Verifying access…', 'Loading your subjects…']}
      />
    );
  }

  // Redirect to login if not authenticated
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  // Redirect to unauthorized if they are an admin trying to access student pages
  if (isAdmin) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

export default StudentProtectedRoute;
