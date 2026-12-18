// import { useEffect, useState } from 'react';
// import api from '../../api/axios';
// import Loader from '../../components/common/Loader';
// import { errMsg, formatDate } from '../../utils/helpers';

// export default function AuthorApplications() {
//   const [items, setItems] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState('');
//   const [busyId, setBusyId] = useState(null);

//   const load = () => api.get('/author-applications').then((r) => setItems(r.data)).catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
//   useEffect(() => { load(); }, []);

//   const review = async (item, action) => {
//     const note = action === 'reject' ? window.prompt('Reason for rejection (required):') : '';
//     if (action === 'reject' && !note?.trim()) return;
//     setBusyId(item.application_id); setError('');
//     try {
//       await api.patch(`/author-applications/${item.application_id}/review`, { action, note });
//       await load();
//     } catch (e) { setError(errMsg(e)); }
//     finally { setBusyId(null); }
//   };

//   if (loading) return <Loader />;
//   return (
//     <section>
//       <h1 className="mb-2 text-2xl font-bold">Author applications</h1>
//       <p className="mb-5 text-sm text-gray-500">Review requests from readers who want to contribute articles.</p>
//       {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
//       {!items.length && <div className="card p-8 text-center text-sm text-gray-500">No applications have been submitted.</div>}
//       <div className="space-y-3">
//         {items.map((item) => (
//           <article key={item.application_id} className="card p-5">
//             <div className="flex flex-wrap items-start justify-between gap-3">
//               <div><h2 className="font-semibold">{item.full_name} <span className="text-sm font-normal text-gray-500">@{item.username}</span></h2><p className="text-xs text-gray-500">{item.email} · {formatDate(item.created_at)}</p></div>
//               <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.status === 'Pending' ? 'bg-amber-100 text-amber-800' : item.status === 'Approved' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{item.status}</span>
//             </div>
//             <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-gray-700 dark:text-slate-300">{item.message}</p>
//             {item.reviewer_note && <p className="mt-2 text-sm text-red-600">Note: {item.reviewer_note}</p>}
//             {item.status === 'Pending' && <div className="mt-4 flex gap-2"><button disabled={busyId === item.application_id} onClick={() => review(item, 'approve')} className="btn-primary">Approve as Author</button><button disabled={busyId === item.application_id} onClick={() => review(item, 'reject')} className="btn-outline">Reject</button></div>}
//           </article>
//         ))}
//       </div>
//     </section>
//   );
// }
