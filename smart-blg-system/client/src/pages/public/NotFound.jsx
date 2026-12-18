import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600">Page not found</p>
      <h1 className="mt-3 text-6xl font-extrabold tracking-tight">404</h1>
      <p className="mt-3 text-gray-600 dark:text-slate-300">The page you are looking for may have moved or no longer exists.</p>
      <Link to="/home" className="btn-primary mt-7">Explore articles</Link>
    </div>
  );
}
