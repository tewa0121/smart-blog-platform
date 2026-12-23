import { API_URL } from '../api/axios';

export const imgUrl = (path) => (path ? (/^https?:/.test(path) ? path : `${API_URL}${path}`) : null);

const fmt = (d, opts) => new Date(d).toLocaleDateString('en-US', opts);
export const formatDate = (d) => (d ? fmt(d, { year: 'numeric', month: 'short', day: 'numeric' }) : '');

// The date a reader cares about: when the post went live
export const postDate = (p) => formatDate(p.published_at || p.created_at);

export function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return formatDate(date);
}

export const errMsg = (err) => {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ECONNABORTED') return 'The server took too long to answer. Please try again.';
  if (err?.message === 'Network Error') return 'Cannot reach the server. Check your connection and try again.';
  return err?.message || 'Something went wrong';
};

export const statusColor = {
  Draft: 'bg-gray-100 text-gray-700 dark:bg-slate-700 dark:text-slate-200',
  Pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-500/20 dark:text-yellow-100',
  Approved: 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-100',
  Rejected: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-100',
  Published: 'bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-100',
};
