import { useEffect, useState } from 'react';
import { getCrops } from '../../services/cropApi';

// Crop display names from the backend's crop catalogue (shared with the crop module). Cached per page load.
let cache = null;
let pending = null;

export function loadCrops() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = getCrops().then((r) => { cache = r.crops || []; return cache; }).catch(() => { pending = null; return []; });
  }
  return pending;
}

export function useCropList() {
  const [list, setList] = useState(cache || []);
  useEffect(() => { let alive = true; loadCrops().then((l) => alive && setList(l)); return () => { alive = false; }; }, []);
  return list;
}

export function useCropNames() {
  const list = useCropList();
  return (id, lang) => {
    const c = list.find((x) => x.id === id);
    if (!c) return id;
    return (lang === 'te' && c.names?.te) || c.names?.en || id;
  };
}
