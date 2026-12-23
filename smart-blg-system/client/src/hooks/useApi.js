import { useCallback, useEffect, useRef, useState } from 'react';
import { errMsg } from '../utils/helpers';

// const { data, loading, error, reload } = useApi(() => api.get('/x'), [deps])
// Never leaves the screen spinning: failures end up in `error`.
export default function useApi(fn, deps = [], { initial = null } = {}) {
  const [state, setState] = useState({ data: initial, loading: true, error: '' });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const run = useCallback(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    fnRef.current()
      .then((r) => !cancelled && setState({ data: r.data, loading: false, error: '' }))
      .catch((e) => !cancelled && setState((s) => ({ ...s, loading: false, error: errMsg(e) })));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => run(), [run]);
  return { ...state, reload: run, setData: (data) => setState((s) => ({ ...s, data })) };
}
