import { useEffect, useState } from 'react';
import api from '../api/axios';
import HospitalDirectory from './HospitalDirectory';

const categories = [
  ['duplicates', 'Potential duplicates'],
  ['contact', 'Unavailable contact numbers'],
  ['district', 'Missing district'],
  ['coordinates', 'Invalid coordinates'],
  ['ownership', 'Ownership issues'],
];

export default function DataQuality() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState('duplicates');
  useEffect(() => {
    const controller = new AbortController();
    api.get('/api/admin/quality', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) { setData(data); setError(''); }
    }).catch(() => {
      if (!controller.signal.aborted) setError('Unable to load data quality statistics.');
    });
    return () => controller.abort();
  }, [revision]);
  const refresh = () => setRevision(n => n + 1);
  return <section className="max-w-4xl mx-auto space-y-5">
    <div className="flex items-center justify-between">
      <h2 className="text-lg font-bold">Data quality {data && `· ${data.total} listings`}</h2>
      <button className="rounded-xl border border-l3 px-4 py-2 bg-white text-sm" onClick={refresh}>Refresh</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p>Loading quality checks…</p>}
    {data && <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {categories.map(([key, label]) => <button key={key} aria-pressed={selected === key}
          className={'text-left rounded-xl border p-4 ' + (selected === key ? 'bg-teal/10 border-teal' : 'bg-white border-l3')}
          onClick={() => setSelected(key)}>
          <strong className="block text-2xl">{data.counts[key]}</strong><span className="text-sm">{label}</span>
        </button>)}
      </div>
      <p className="text-sm text-mid">Counts may overlap. Potential duplicates require manual verification.</p>
      {data.brokenManagers.length > 0 && <details className="bg-white rounded-xl p-4 border border-l3">
        <summary>{data.brokenManagers.length} broken manager links</summary>
        {data.brokenManagers.map(user => <p key={user._id} className="text-sm break-words py-2">{user.name} · listing {user.managedHospital}</p>)}
      </details>}
      <HospitalDirectory key={selected} quality={selected} onChange={refresh} />
    </>}
  </section>;
}
