import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import StatCard from '../../components/common/StatCard';
import ErrorState from '../../components/common/ErrorState';
import EmailBanner from '../../components/common/EmailBanner';

export default function EditorDashboard() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const posts = useApi(() => api.get('/posts/manage/all'), []);
  const list = posts.data || [];
  const count = (s) => list.filter((p) => p.status === s).length;

  return (
    <div className="space-y-6">
      <EmailBanner />
      <div className="card p-6">
        <h1 className="text-2xl font-bold">Welcome, {user.full_name} 👋</h1>
        <p className="muted mt-1">{count('Pending')} post(s) waiting for your review.</p>
        <Link to="/dashboard/review" className="btn-primary mt-4">Open Review Queue</Link>
      </div>
      {posts.error ? <ErrorState message={posts.error} onRetry={posts.reload} /> : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Pending" value={count('Pending')} color="text-yellow-600 dark:text-yellow-400" />
          <StatCard label="Approved" value={count('Approved')} color="text-blue-600 dark:text-blue-400" />
          <StatCard label="Rejected" value={count('Rejected')} color="text-red-600" />
          <StatCard label="Published" value={count('Published')} color="text-green-600 dark:text-green-400" />
        </div>
      )}
    </div>
  );
}
