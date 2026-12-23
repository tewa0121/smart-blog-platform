import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import StatCard from '../../components/common/StatCard';
import ErrorState from '../../components/common/ErrorState';
import EmailBanner from '../../components/common/EmailBanner';

export default function AuthorDashboard() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const posts = useApi(() => api.get('/posts/mine'), []);
  const list = posts.data || [];
  const count = (s) => list.filter((p) => p.status === s).length;
  const views = list.reduce((n, p) => n + p.views, 0);
  const likes = list.reduce((n, p) => n + p.like_count, 0);

  return (
    <div className="space-y-6">
      <EmailBanner />
      <div className="card p-6">
        <h1 className="text-2xl font-bold">Welcome, {user.full_name} 👋</h1>
        <p className="muted mt-1">Role: {user.role}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/dashboard/create-post" className="btn-primary">{user.role === 'Contributor' ? 'Submit a Post' : 'Create Post'}</Link>
          <Link to={`/authors/${user.user_id}`} className="btn-outline">My public page</Link>
        </div>
      </div>
      {posts.error ? <ErrorState message={posts.error} onRetry={posts.reload} /> : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <StatCard label="Drafts" value={count('Draft')} color="text-gray-700 dark:text-slate-200" />
          <StatCard label="Pending review" value={count('Pending')} color="text-yellow-600 dark:text-yellow-400" />
          <StatCard label="Rejected" value={count('Rejected')} color="text-red-600" />
          <StatCard label="Published" value={count('Published')} color="text-green-600 dark:text-green-400" />
          <StatCard label="Total views" value={views} color="text-blue-600 dark:text-blue-400" />
          <StatCard label="Total likes" value={likes} color="text-rose-600" />
        </div>
      )}
    </div>
  );
}
