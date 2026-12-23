import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import StatCard from '../../components/common/StatCard';
import ErrorState from '../../components/common/ErrorState';
import { timeAgo } from '../../utils/helpers';

const icon = { user: '👤', post: '📝', comment: '💬' };

export default function AdminDashboard() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const rep = useApi(() => api.get('/reports'), []);
  const report = rep.data;
  const pending = report?.postsByStatus.find((s) => s.status === 'Pending')?.count || 0;

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <h1 className="text-2xl font-bold">Welcome, {user.full_name} 👋</h1>
        <p className="muted mt-1">You have full control of the system.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/dashboard/users" className="btn-primary">Manage Users</Link>
          <Link to="/dashboard/all-posts" className="btn-outline">All Posts</Link>
          <Link to="/dashboard/author-requests" className="btn-outline">
            Writer requests{report?.totals.pendingAuthorRequests ? ` (${report.totals.pendingAuthorRequests})` : ''}
          </Link>
          <Link to="/dashboard/reports" className="btn-outline">Reports</Link>
        </div>
      </div>

      {rep.error ? <ErrorState message={rep.error} onRetry={rep.reload} /> : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Users" value={report?.totals.users ?? '…'} />
            <StatCard label="Posts" value={report?.totals.posts ?? '…'} color="text-green-600 dark:text-green-400" />
            <StatCard label="Comments" value={report?.totals.comments ?? '…'} color="text-blue-600 dark:text-blue-400" />
            <StatCard label="Pending posts" value={report ? pending : '…'} color="text-yellow-600 dark:text-yellow-400" />
          </div>

          <div className="card p-5">
            <h2 className="mb-3 text-lg font-semibold">Recent Activities</h2>
            {!report && <p className="muted text-sm">Loading…</p>}
            {report && report.recent.length === 0 && <p className="muted text-sm">No activity yet.</p>}
            <ul className="divide-y dark:divide-slate-700">
              {report?.recent.map((a, i) => (
                <li key={i} className="flex items-start gap-3 py-3">
                  <span className="text-xl" aria-hidden="true">{icon[a.type]}</span>
                  <div className="min-w-0 flex-1 text-sm">
                    <p><b>{a.actor}</b> {a.text}</p>
                    <p className="muted text-xs">{timeAgo(a.at)}</p>
                  </div>
                  {a.post_id && <Link to={`/posts/${a.post_id}`} className="text-xs text-indigo-600 hover:underline dark:text-indigo-300">View</Link>}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
