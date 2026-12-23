import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout';
import DashboardLayout from '../layouts/DashboardLayout';
import AuthLayout from '../layouts/AuthLayout';
import ProtectedRoute from '../components/common/ProtectedRoute';
import Loader from '../components/common/Loader';
import useAuth from '../hooks/useAuth';

const Landing = lazy(() => import('../pages/public/Landing'));
const Login = lazy(() => import('../pages/auth/Login'));
const Register = lazy(() => import('../pages/auth/Register'));
const Home = lazy(() => import('../pages/public/Home'));
const PostDetails = lazy(() => import('../pages/public/PostDetails'));
const NotFound = lazy(() => import('../pages/public/NotFound'));
const AuthorPage = lazy(() => import('../pages/public/AuthorPage'));
const ForgotPassword = lazy(() => import('../pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('../pages/auth/ResetPassword'));
const VerifyEmail = lazy(() => import('../pages/auth/VerifyEmail'));
const AuthorRequests = lazy(() => import('../pages/admin/AuthorRequests'));
const Feed = lazy(() => import('../pages/subscriber/Feed'));
const Bookmarks = lazy(() => import('../pages/subscriber/Bookmarks'));
const Following = lazy(() => import('../pages/subscriber/Following'));
const BecomeWriter = lazy(() => import('../pages/subscriber/BecomeWriter'));

const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'));
const ManageUsers = lazy(() => import('../pages/admin/ManageUsers'));
const ManageRoles = lazy(() => import('../pages/admin/ManageRoles'));
const AllPosts = lazy(() => import('../pages/admin/AllPosts'));
const Reports = lazy(() => import('../pages/admin/Reports'));
const Settings = lazy(() => import('../pages/admin/Settings'));
const EditorDashboard = lazy(() => import('../pages/editor/EditorDashboard'));
const ReviewQueue = lazy(() => import('../pages/editor/ReviewQueue'));
const ReviewPost = lazy(() => import('../pages/editor/ReviewPost'));
const AuthorDashboard = lazy(() => import('../pages/author/AuthorDashboard'));
const CreatePost = lazy(() => import('../pages/author/CreatePost'));
const EditPost = lazy(() => import('../pages/author/EditPost'));
const MyPosts = lazy(() => import('../pages/author/MyPosts'));
const SubscriberDashboard = lazy(() => import('../pages/subscriber/SubscriberDashboard'));
const Profile = lazy(() => import('../pages/subscriber/Profile'));
const MyComments = lazy(() => import('../pages/subscriber/MyComments'));
const Notifications = lazy(() => import('../pages/subscriber/Notifications'));

function DashboardHome() {
  const { user } = useAuth();
  if (user.role === 'Admin') return <AdminDashboard />;
  if (user.role === 'Editor') return <EditorDashboard />;
  if (user.role === 'Author' || user.role === 'Contributor') return <AuthorDashboard />;
  return <SubscriberDashboard />;
}

// "/" shows the landing page to guests, and the dashboard to logged-in users
// (logged-in readers reach the blog itself through /home)
function LandingOrDashboard() {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Landing />;
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<Loader />}>
    <Routes>
      <Route path="/" element={<LandingOrDashboard />} />

      {/* Clean pages: no navbar, no search */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
      </Route>

      {/* Public blog */}
      <Route element={<PublicLayout />}>
        <Route path="/home" element={<Home />} />
        <Route path="/posts/:id" element={<PostDetails />} />
        <Route path="/authors/:id" element={<AuthorPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          {/* Every logged-in user */}
          <Route path="/dashboard" element={<DashboardHome />} />
          <Route path="/dashboard/profile" element={<Profile />} />
          <Route path="/dashboard/notifications" element={<Notifications />} />
          <Route path="/dashboard/my-comments" element={<MyComments />} />
          <Route path="/dashboard/feed" element={<Feed />} />
          <Route path="/dashboard/bookmarks" element={<Bookmarks />} />
          <Route path="/dashboard/following" element={<Following />} />
          <Route path="/dashboard/become-writer" element={<BecomeWriter />} />

          {/* Admin only */}
          <Route element={<ProtectedRoute roles={['Admin']} />}>
            <Route path="/dashboard/users" element={<ManageUsers />} />
            <Route path="/dashboard/roles" element={<ManageRoles />} />
            <Route path="/dashboard/reports" element={<Reports />} />
            <Route path="/dashboard/settings" element={<Settings />} />
            <Route path="/dashboard/author-requests" element={<AuthorRequests />} />
          </Route>

          {/* Admin + Editor */}
          <Route element={<ProtectedRoute roles={['Admin', 'Editor']} />}>
            <Route path="/dashboard/all-posts" element={<AllPosts />} />
            <Route path="/dashboard/review" element={<ReviewQueue />} />
            <Route path="/dashboard/review/:id" element={<ReviewPost />} />
          </Route>

          {/* Everyone who writes */}
          <Route element={<ProtectedRoute roles={['Admin', 'Editor', 'Author', 'Contributor']} />}>
            <Route path="/dashboard/create-post" element={<CreatePost />} />
            <Route path="/dashboard/edit-post/:id" element={<EditPost />} />
            <Route path="/dashboard/my-posts" element={<MyPosts />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
  );
}