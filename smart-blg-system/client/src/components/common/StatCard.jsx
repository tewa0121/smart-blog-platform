export default function StatCard({ label, value, color = 'text-indigo-600 dark:text-indigo-300' }) {
  return (
    <div className="card p-4">
      <p className="text-sm text-gray-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${color}`}>{value}</p>
    </div>
  );
}