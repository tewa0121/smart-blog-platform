import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import StatCard from '../../components/common/StatCard';
import Loader from '../../components/common/Loader';
import ErrorNotice from '../../components/common/ErrorNotice';

export default function AuthorDashboard() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    return api.get('/posts/mine').then((r) => setPosts(r.data))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load your posts.'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);
  const count = (status) => posts.filter((post) => post.status === status).length;

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <h1 className="text-2xl font-bold">Welcome, {user.full_name} 👋</h1>
        <p className="mt-1 text-gray-600 dark:text-slate-300">Role: {user.role}</p>
        <Link to="/dashboard/create-post" className="btn-primary mt-4">{user.role === 'Contributor' ? 'Submit a Post' : 'Create Post'}</Link>
      </div>
      <ErrorNotice message={error} onRetry={load} />
      {loading ? <Loader /> : <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Drafts" value={count('Draft')} color="text-gray-700" />
        <StatCard label="Pending review" value={count('Pending')} color="text-yellow-600" />
        <StatCard label="Rejected" value={count('Rejected')} color="text-red-600" />
        <StatCard label="Published" value={count('Published')} color="text-green-600" />
      </div>}
    </div>
  );
}
