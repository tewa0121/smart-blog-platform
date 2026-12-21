import { Link } from 'react-router-dom';

export default function EmptyState({ icon = '📭', title, text, action }) {
  return (
    <div className="card p-8 text-center">
      <p className="text-4xl">{icon}</p>
      <p className="mt-2 font-medium">{title}</p>
      {text && <p className="muted mt-1 text-sm">{text}</p>}
      {action && <Link to={action.to} className="btn-primary mt-4">{action.label}</Link>}
    </div>
  );
}
