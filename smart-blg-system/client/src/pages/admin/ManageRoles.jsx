import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import Loader from '../../components/common/Loader';
import ErrorNotice from '../../components/common/ErrorNotice';

const rows = [
  ['Read posts', 1, 1, 1, 1, 1],
  ['Write posts', 1, 1, 1, 1, 0],
  ['Publish', 1, 1, 1, 0, 0],
  ["Edit others' posts", 1, 1, 0, 0, 0],
  ['Manage users', 1, 0, 0, 0, 0],
  ['System settings', 1, 0, 0, 0, 0],
];

export default function ManageRoles() {
  const [roles, setRoles] = useState(null);
  const [counts, setCounts] = useState({});
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [roleResponse, reportResponse] = await Promise.all([api.get('/roles'), api.get('/reports')]);
      setRoles(roleResponse.data);
      setCounts(Object.fromEntries(reportResponse.data.usersByRole.map((item) => [item.role_name, item.count])));
    } catch (e) {
      setError(e?.response?.data?.message || 'Could not load role information.');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!roles && !error) return <Loader />;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Manage Roles</h1>
      <ErrorNotice message={error} onRetry={load} />
      {roles && <>
        <div className="grid gap-4 sm:grid-cols-2">
          {roles.map((role) => (
            <div key={role.role_id} className="card p-4">
              <div className="flex items-center justify-between"><h3 className="font-semibold">{role.role_name}</h3><span className="rounded bg-indigo-100 px-2 py-0.5 text-xs text-indigo-700">{counts[role.role_name] ?? 0} users</span></div>
              <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">{role.description}</p>
            </div>
          ))}
        </div>
        <div className="card overflow-x-auto">
          <table className="w-full text-center text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="p-3 text-left">Permission</th>{['Admin', 'Editor', 'Author', 'Contributor', 'Subscriber'].map((name) => <th key={name} className="p-3">{name}</th>)}</tr></thead>
            <tbody>{rows.map(([label, ...values]) => <tr key={label} className="border-t"><td className="p-3 text-left">{label}</td>{values.map((value, index) => <td key={index} className={`p-3 ${value ? 'text-green-600' : 'text-red-400'}`}>{value ? '✓' : '✗'}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="text-sm text-gray-500">To change a user's role, go to Manage Users.</p>
      </>}
    </div>
  );
}
