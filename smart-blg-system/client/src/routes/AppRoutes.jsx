
import { Navigate, Route, Routes } from 'react-router-dom';

import PublicLayout from '../layouts/PublicLayout.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';

import ProtectedRoute from '../components/common/ProtectedRoute.jsx';
import Loader from '../components/common/Loader.jsx';
import useAuth from '../hooks/useAuth.js';

// Public pages
import Landing from '../pages/public/Landing.jsx';
import Home from '../pages/public/Home.jsx';
import PostDetails from '../pages/public/PostDetails.jsx';
import NotFound from '../pages/public/NotFound.jsx';
import AuthorProfile from '../pages/public/AuthorProfile.jsx';
import CategoryPosts from '../pages/public/CategoryPosts.jsx';

// Authentication pages
import Login from '../pages/auth/Login.jsx';
import Register from '../pages/auth/Register.jsx';

// Admin pages
import AdminDashboard from '../pages/admin/AdminDashboard.jsx';
import ManageUsers from '../pages/admin/ManageUsers.jsx';
import ManageRoles from '../pages/admin/ManageRoles.jsx';
import AllPosts from '../pages/admin/AllPosts.jsx';
import Reports from '../pages/admin/Reports.jsx';
import Settings from '../pages/admin/Settings.jsx';
import AuthorApplications from '../pages/admin/AuthorApplications.jsx';

// Editor pages
import EditorDashboard from '../pages/editor/EditorDashboard.jsx';
import ReviewQueue from '../pages/editor/ReviewQueue.jsx';
import ReviewPost from '../pages/editor/ReviewPost.jsx';

// Author pages
import AuthorDashboard from '../pages/author/AuthorDashboard.jsx';
import CreatePost from '../pages/author/CreatePost.jsx';
import EditPost from '../pages/author/EditPost.jsx';
import MyPosts from '../pages/author/MyPosts.jsx';

// Subscriber pages
import SubscriberDashboard from '../pages/subscriber/SubscriberDashboard.jsx';
import Profile from '../pages/subscriber/Profile.jsx';
import MyComments from '../pages/subscriber/MyComments.jsx';
import Notifications from '../pages/subscriber/Notifications.jsx';
import Bookmarks from '../pages/subscriber/Bookmarks.jsx';
import BecomeAuthor from '../pages/subscriber/BecomeAuthor.jsx';

// Dashboard home based on user role
function DashboardHome() {
  const { user, loading } = useAuth();

  if (loading) return <Loader />;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  switch (user.role) {
    case 'Admin':
      return <AdminDashboard />;

    case 'Editor':
      return <EditorDashboard />;

    case 'Author':
    case 'Contributor':
      return <AuthorDashboard />;

    default:
      return <SubscriberDashboard />;
  }
}

// Show landing page to guests and dashboard to logged-in users
function LandingOrDashboard() {
  const { user, loading } = useAuth();

  if (loading) return <Loader />;

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Landing />;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Landing */}
      <Route path="/" element={<LandingOrDashboard />} />

      {/* Authentication */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      {/* Public blog */}
      <Route element={<PublicLayout />}>
        <Route path="/home" element={<Home />} />
        <Route path="/posts/:id" element={<PostDetails />} />
        <Route path="/authors/:username" element={<AuthorProfile />} />
        <Route path="/categories/:id" element={<CategoryPosts />} />
      </Route>

      {/* Protected dashboard */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>

          {/* All logged-in users */}
          <Route path="/dashboard" element={<DashboardHome />} />
          <Route path="/dashboard/profile" element={<Profile />} />
          <Route path="/dashboard/notifications" element={<Notifications />} />
          <Route path="/dashboard/my-comments" element={<MyComments />} />
          <Route path="/dashboard/bookmarks" element={<Bookmarks />} />

          {/* Subscriber only */}
          <Route element={<ProtectedRoute roles={['Subscriber']} />}>
            <Route
              path="/dashboard/become-author"
              element={<BecomeAuthor />}
            />
          </Route>

          {/* Admin only */}
          <Route element={<ProtectedRoute roles={['Admin']} />}>
            <Route path="/dashboard/users" element={<ManageUsers />} />
            <Route path="/dashboard/roles" element={<ManageRoles />} />
            <Route path="/dashboard/reports" element={<Reports />} />
            <Route path="/dashboard/settings" element={<Settings />} />
            <Route
              path="/dashboard/author-applications"
              element={<AuthorApplications />}
            />
          </Route>

          {/* Admin and Editor */}
          <Route element={<ProtectedRoute roles={['Admin', 'Editor']} />}>
            <Route path="/dashboard/all-posts" element={<AllPosts />} />
            <Route path="/dashboard/review" element={<ReviewQueue />} />
            <Route path="/dashboard/review/:id" element={<ReviewPost />} />
          </Route>

          {/* Users who can write */}
          <Route
            element={
              <ProtectedRoute
                roles={['Admin', 'Editor', 'Author', 'Contributor']}
              />
            }
          >
            <Route path="/dashboard/create-post" element={<CreatePost />} />
            <Route path="/dashboard/edit-post/:id" element={<EditPost />} />
            <Route path="/dashboard/my-posts" element={<MyPosts />} />
          </Route>

        </Route>
      </Route>

      {/* Not found */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
