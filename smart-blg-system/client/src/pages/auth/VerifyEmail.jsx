import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { errMsg } from '../../utils/helpers';

export default function VerifyEmail() {
  useDocumentTitle('Verify e-mail');
  const [params] = useSearchParams();
  const token = params.get('token');
  const { user, refresh } = useAuth();
  const [state, setState] = useState({ status: 'working', message: '' });

  useEffect(() => {
    if (!token) return setState({ status: 'error', message: 'This link is incomplete.' });
    api.post('/auth/verify-email', { token })
      .then((r) => { setState({ status: 'ok', message: r.data.message }); if (user) refresh(); })
      .catch((e) => setState({ status: 'error', message: errMsg(e) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="card space-y-4 p-6 text-center">
      <h1 className="text-2xl font-bold">E-mail verification</h1>
      {state.status === 'working' && <p className="muted">Checking your link…</p>}
      {state.status === 'ok' && <p className="alert-ok">{state.message}</p>}
      {state.status === 'error' && <p className="alert-error">{state.message}</p>}
      <Link to={user ? '/dashboard' : '/login'} className="btn-primary">Continue</Link>
    </div>
  );
}
