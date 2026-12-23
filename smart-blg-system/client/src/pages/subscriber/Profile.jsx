import { useState } from 'react';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import EmailBanner from '../../components/common/EmailBanner';
import { errMsg } from '../../utils/helpers';

export default function Profile() {
  useDocumentTitle('My profile');
  const { user, refresh } = useAuth();
  const [form, setForm] = useState({ full_name: user.full_name, username: user.username, email: user.email, bio: user.bio || '' });
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const flash = (type, text) => setMsg({ type, text });
  const writer = user.role !== 'Subscriber';

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.put('/users/profile', form);
      await refresh();
      flash('ok', 'Profile updated');
    } catch (err) { flash('err', errMsg(err)); }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    try {
      const r = await api.put('/users/password', pw);
      if (r.data.token) localStorage.setItem('token', r.data.token); // older sessions are signed out
      setPw({ current_password: '', new_password: '' });
      flash('ok', 'Password changed. Other devices were signed out.');
    } catch (err) { flash('err', errMsg(err)); }
  };

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">My Profile</h1>
      <EmailBanner />
      {msg.text && <p className={msg.type === 'ok' ? 'alert-ok' : 'alert-error'} role="status">{msg.text}</p>}

      <form onSubmit={saveProfile} className="card space-y-3 p-5">
        <h2 className="font-semibold">Account details <span className="chip ml-2">{user.role}</span></h2>
        <input className="input" placeholder="Full name" aria-label="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
        <input className="input" placeholder="Username" aria-label="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
        <input className="input" type="email" placeholder="Email" aria-label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        <div>
          <textarea className="input" rows="3" maxLength={500} placeholder={writer ? 'Short bio, shown on your author page' : 'Short bio'} aria-label="Bio" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          <p className="muted mt-1 text-right text-xs">{form.bio.length}/500</p>
        </div>
        <button className="btn-primary">Save changes</button>
      </form>

      <form onSubmit={savePassword} className="card space-y-3 p-5">
        <h2 className="font-semibold">Change password</h2>
        <input className="input" type="password" placeholder="Current password" aria-label="Current password" autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} required />
        <input className="input" type="password" placeholder="New password (min 8 characters)" aria-label="New password" autoComplete="new-password" minLength={8} value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required />
        <button className="btn-primary">Change password</button>
      </form>
    </div>
  );
}
