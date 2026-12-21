import { useState } from 'react';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { errMsg } from '../../utils/helpers';

// Reminder shown to users whose e-mail address is not verified yet.
export default function EmailBanner() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [devLink, setDevLink] = useState('');
  if (!user || user.email_verified) return null;

  const resend = async () => {
    setBusy(true);
    try {
      const r = await api.post('/auth/resend-verification');
      toast(r.data.message, 'ok');
      if (r.data.dev_verify_link) setDevLink(r.data.dev_verify_link);
    } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="alert-warn flex flex-wrap items-center gap-3">
      <span>Please verify your e-mail address ({user.email}).</span>
      <button onClick={resend} disabled={busy} className="btn-outline !py-1">Send verification link</button>
      {devLink && <a className="break-all text-xs underline" href={devLink}>Development: open link</a>}
    </div>
  );
}
