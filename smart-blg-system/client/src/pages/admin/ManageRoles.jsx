import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';

const rows = [
  ['Read posts', 1, 1, 1, 1, 1],
  ['Write posts', 1, 1, 1, 1, 0],
  ['Publish', 1, 1, 1, 0, 0],
  ["Edit others' posts", 1, 1, 0, 0, 0],
  ['Manage users', 1, 0, 0, 0, 0],
  ['System settings', 1, 0, 0, 0, 0],
];

export default function ManageRoles() {
  const rolesReq = useApi(() => api.get('/roles'), []);
  const reportReq = useApi(() => api.get('/reports'), []);
  const roles = rolesReq.data;
  const counts = Object.fromEntries((reportReq.data?.usersByRole || []).map((x) => [x.role_name, x.count]));

  if (rolesReq.error) return <ErrorState message={rolesReq.error} onRetry={rolesReq.reload} />;
  if (!roles) return <Loader />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Manage Roles</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {roles.map((r) => (
          <div key={r.role_id} className="card p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{r.role_name}</h3>
              <span className="rounded bg-indigo-100 dark:bg-indigo-500/20 px-2 py-0.5 text-xs text-indigo-700 dark:text-indigo-200">{counts[r.role_name] ?? 0} users</span>
            </div>
            <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">{r.description}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-center text-sm">
          <thead className="bg-gray-50 dark:bg-slate-900 text-xs uppercase text-gray-500 dark:text-slate-400">
            <tr>
              <th className="p-3 text-left">Permission</th>
              {['Admin', 'Editor', 'Author', 'Contributor', 'Subscriber'].map((n) => <th key={n} className="p-3">{n}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, ...v]) => (
              <tr key={label} className="border-t">
                <td className="p-3 text-left">{label}</td>
                {v.map((x, i) => <td key={i} className={`p-3 ${x ? 'text-green-600 dark:text-green-400' : 'text-red-400'}`}>{x ? '✓' : '✗'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-gray-500 dark:text-slate-400">To change a user's role, go to Manage Users.</p>
    </div>
  );
}