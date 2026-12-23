import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import StatCard from '../../components/common/StatCard';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';

function Bars({ title, rows, label }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="card p-4">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {rows.length === 0 && <p className="muted text-sm">No data yet.</p>}
      {rows.map((r) => (
        <div key={r[label]} className="mb-2">
          <div className="flex justify-between text-sm"><span>{r[label]}</span><span>{r.count}</span></div>
          <div className="h-2 rounded bg-gray-100 dark:bg-slate-700">
            <div className="h-2 rounded bg-indigo-600" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Reports() {
  useDocumentTitle('Reports');
  const rep = useApi(() => api.get('/reports'), []);
  const r = rep.data;
  if (rep.error) return <ErrorState message={rep.error} onRetry={rep.reload} />;
  if (!r) return <Loader />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">System Report</h1>
        <button onClick={() => window.print()} className="btn-outline no-print">🖨️ Print</button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total users" value={r.totals.users} />
        <StatCard label="Total posts" value={r.totals.posts} color="text-green-600 dark:text-green-400" />
        <StatCard label="Comments" value={r.totals.comments} color="text-blue-600 dark:text-blue-400" />
        <StatCard label="Likes" value={r.totals.likes} color="text-rose-600" />
        <StatCard label="Article views" value={r.totals.views} color="text-purple-600" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Bars title="Users by role" rows={r.usersByRole} label="role_name" />
        <Bars title="Posts by status" rows={r.postsByStatus} label="status" />
        <Bars title="Posts by category" rows={r.postsByCategory} label="category_name" />
        <div className="card p-4">
          <h3 className="mb-3 font-semibold">Most discussed posts</h3>
          {r.topPosts.length === 0 && <p className="muted text-sm">No published posts yet.</p>}
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {r.topPosts.map((p) => (
              <li key={p.post_id}>
                <Link to={`/posts/${p.post_id}`} className="text-indigo-600 hover:underline dark:text-indigo-300">{p.title}</Link> ({p.comments} comments)
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
