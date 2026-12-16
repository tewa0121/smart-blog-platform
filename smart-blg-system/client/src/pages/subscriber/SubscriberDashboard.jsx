import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import StatCard from '../../components/common/StatCard';
import ErrorNotice from '../../components/common/ErrorNotice';

export default function SubscriberDashboard() {
  const { user } = useAuth();
  const [comments, setComments] = useState(0);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const results = await Promise.allSettled([
      api.get('/comments/mine'),
      api.get('/notifications/unread-count'),
    ]);
    if (results[0].status === 'fulfilled') setComments(results[0].value.data.length);
    if (results[1].status === 'fulfilled') setUnread(results[1].value.data.count);
    if (results.some((result) => result.status === 'rejected')) setError('Some dashboard information could not be loaded.');
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <h1 className="text-2xl font-bold">Welcome, {user.full_name} 👋</h1>
        <p className="mt-1 text-gray-600 dark:text-slate-300">Read posts, leave comments and get notified about new articles.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/home" className="btn-primary">Browse posts</Link>
          <Link to="/dashboard/become-author" className="btn-outline">Become a writer</Link>
        </div>
      </div>
      <ErrorNotice message={error} onRetry={load} />
      <div className="grid grid-cols-2 gap-4">
        <StatCard label="My comments" value={comments} color="text-blue-600" />
        <StatCard label="Unread notifications" value={unread} color="text-red-600" />
      </div>
    </div>
  );
}
