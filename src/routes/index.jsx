// Main Routes Configuration
// Defines all application routes with authentication protection
import React from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import ProtectedRoute from './ProtectedRoute';
import StudentProtectedRoute from './StudentProtectedRoute';

// Admin Imports
import AdminLogin from '../admin/pages/AdminLogin';
import AdminLayout from '../admin/layouts/AdminLayout';
import Dashboard from '../admin/pages/Dashboard';
import AddQuestion from '../admin/pages/AddQuestion';
import ManageQuestions from '../admin/pages/ManageQuestions';
import CreateTest from '../admin/pages/CreateTest';
import ManageTests from '../admin/pages/ManageTests';
import Students from '../admin/pages/Students';
import Subscriptions from '../admin/pages/Subscriptions';
import Analytics from '../admin/pages/Analytics';
import Subjects from '../admin/pages/Subjects';
import Pricing from '../admin/pages/Pricing';
import DailyChallenges from '../admin/pages/DailyChallenges';
import Maintenance from '../admin/pages/Maintenance';

// Student Imports
import StudentLayout from '../student/layouts/StudentLayout';
import LandingPage from '../student/pages/LandingPage';
import StudentLogin from '../student/pages/StudentLogin';
import StudentRegister from '../student/pages/StudentRegister';
import ForgotPassword from '../student/pages/ForgotPassword';
import StudentDashboard from '../student/pages/StudentDashboard';
import SubjectTests from '../student/pages/SubjectTests';
import TestPage from '../student/pages/TestPage';
import ResultPage from '../student/pages/ResultPage';
import Bookmarks from '../student/pages/Bookmarks';
import DailyChallenge from '../student/pages/DailyChallenge';
import Leaderboard from '../student/pages/Leaderboard';
import StudentAnalytics from '../student/pages/StudentAnalytics';
import VerifyEmail from '../student/pages/VerifyEmail';
import Unauthorized from '../student/pages/Unauthorized';
import PricingPage from '../student/pages/PricingPage';
import Checkout from '../student/pages/Checkout';
import SubscriptionDashboard from '../student/pages/SubscriptionDashboard';

// Define routes
const router = createBrowserRouter([
  {
    path: '/admin/login',
    element: <AdminLogin />,
  },
  {
    path: '/admin',
    element: (
      <ProtectedRoute>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: 'dashboard',
        element: <Dashboard />,
      },
      {
        path: 'subjects',
        element: <Subjects />,
      },
      {
        path: 'pricing',
        element: <Pricing />,
      },
      {
        path: 'add-question',
        element: <AddQuestion />,
      },
      {
        path: 'manage-questions',
        element: <ManageQuestions />,
      },
      {
        path: 'create-test',
        element: <CreateTest />,
      },
      {
        path: 'manage-tests',
        element: <ManageTests />,
      },
      {
        path: 'daily-challenges',
        element: <DailyChallenges />,
      },
      {
        path: 'students',
        element: <Students />,
      },
      {
        path: 'subscriptions',
        element: <Subscriptions />,
      },
      {
        path: 'analytics',
        element: <Analytics />,
      },
      {
        path: 'maintenance',
        element: <Maintenance />,
      },
      {
        index: true,
        element: <Dashboard />,
      },
    ],
  },
  // Student Routes
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/login',
    element: <StudentLogin />,
  },
  {
    path: '/register',
    element: <StudentRegister />,
  },
  {
    path: '/forgot-password',
    element: <ForgotPassword />,
  },
  {
    path: '/verify-email',
    element: <VerifyEmail />,
  },
  {
    path: '/unauthorized',
    element: <Unauthorized />,
  },
  {
    path: '/student',
    element: (
      <StudentProtectedRoute>
        <StudentLayout />
      </StudentProtectedRoute>
    ),
    children: [
      {
        path: 'dashboard',
        element: <StudentDashboard />,
      },
      {
        path: 'subject/:subjectId/tests',
        element: <SubjectTests />,
      },
      {
        path: 'test/:testId',
        element: <TestPage />,
      },
      {
        path: 'result/:resultId',
        element: <ResultPage />,
      },
      {
        path: 'bookmarks',
        element: <Bookmarks />,
      },
      {
        path: 'challenge',
        element: <DailyChallenge />,
      },
      {
        path: 'leaderboard',
        element: <Leaderboard />,
      },
      {
        path: 'analytics',
        element: <StudentAnalytics />,
      },
      {
        path: 'pricing',
        element: <PricingPage />,
      },
      {
        path: 'checkout',
        element: <Checkout />,
      },
      {
        path: 'subscription',
        element: <SubscriptionDashboard />,
      },
      {
        index: true,
        element: <StudentDashboard />,
      },
    ]
  }
]);

// App Routes Component
const AppRoutes = () => {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
};

export default AppRoutes;
