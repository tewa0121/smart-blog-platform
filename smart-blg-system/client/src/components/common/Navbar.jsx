import { useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import Avatar from './Avatar';
import ThemeToggle from './ThemeToggle';
import NotificationBell from '../notifications/NotificationBell';

export default function Navbar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('search') || '');

  const search = (e) => {
    e.preventDefault();
    navigate(q.trim() ? `/home?search=${encodeURIComponent(q.trim())}` : '/home');
  };

  const link = ({ isActive }) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'text-indigo-600 dark:text-indigo-300' : 'text-gray-600 hover:text-indigo-600 dark:text-slate-300'}`;

  return (
    <nav className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur dark:border-slate-700 dark:bg-slate-800/90">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link to="/home" className="text-xl font-bold text-indigo-600 dark:text-indigo-300">📝 Smart Blog</Link>
        <div className="hidden items-center sm:flex">
          <NavLink to="/home" className={link}>Articles</NavLink>
          {user && <NavLink to="/dashboard/feed" className={link}>My feed</NavLink>}
        </div>

        <form onSubmit={search} role="search" className="order-last flex w-full sm:order-none sm:mx-auto sm:w-auto sm:max-w-sm sm:flex-1">
          <input className="input" type="search" aria-label="Search articles" placeholder="Search articles…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>

        <div className="ml-auto flex items-center gap-3">
          <ThemeToggle />
          {user ? (
            <>
              <NotificationBell />
              <Avatar />
            </>
          ) : (
            <>
              <Link to="/login" className="btn-outline">Login</Link>
              <Link to="/register" className="btn-primary hidden sm:inline-flex">Join</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
