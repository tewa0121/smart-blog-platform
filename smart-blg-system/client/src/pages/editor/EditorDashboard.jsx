import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import StatCard from '../../components/common/StatCard';
import Loader from '../../components/common/Loader';
import ErrorNotice from '../../components/common/ErrorNotice';

export default function EditorDashboard() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    return api.get('/posts/manage/all').then((r) => setPosts(r.data))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load editorial statistics.'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);
  const count = (status) => posts.filter((post) => post.status === status).length;

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <h1 className="text-2xl font-bold">Welcome, {user.full_name} 👋</h1>
        <p className="mt-1 text-gray-600 dark:text-slate-300">{count('Pending')} post(s) waiting for your review.</p>
        <Link to="/dashboard/review" className="btn-primary mt-4">Open Review Queue</Link>
      </div>
      <ErrorNotice message={error} onRetry={load} />
      {loading ? <Loader /> : <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pending" value={count('Pending')} color="text-yellow-600" />
        <StatCard label="Approved" value={count('Approved')} color="text-blue-600" />
        <StatCard label="Rejected" value={count('Rejected')} color="text-red-600" />
        <StatCard label="Published" value={count('Published')} color="text-green-600" />
      </div>}
    </div>
  );
}
