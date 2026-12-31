import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import api from '../api/axios';
import MapView from './MapView';
import { ChangeList, History } from './ListingReview';
import { calculateDistance } from '../utils/distance';
import { validPhone } from '../utils/phone';

const input = 'min-w-0 w-full rounded-xl border border-l3 bg-white px-3 py-2 text-sm text-ink';
const button = 'rounded-xl border border-l3 px-4 py-2 text-sm font-semibold disabled:opacity-50';
const specialties = ['Paediatric', 'General', 'Emergency', 'Surgery', 'ENT', 'Dermatology', 'Orthopaedic', 'Neurology'];

function Filters({ apply }) {
  return (
    <form className="rounded-2xl border border-l3 bg-white p-4 grid sm:grid-cols-2 md:grid-cols-3 gap-3"
      onSubmit={e => {
        e.preventDefault();
        apply(Object.fromEntries(new FormData(e.currentTarget)));
      }}>
      <input className={input} name="q" aria-label="Hospital name or address" placeholder="Hospital name or address" maxLength={120} />
      <input className={input} name="district" aria-label="City or district" placeholder="City or district" maxLength={120} />
      <input className={input} name="owner" aria-label="Submitter name or email" placeholder="Submitter name or email" maxLength={120} />
      <select name="specialty" aria-label="Specialty" className={input}>
        <option value="">All specialties</option>
        {specialties.map(name => <option key={name}>{name}</option>)}
      </select>
      <select name="status" aria-label="Approval status" className={input}>
        <option value="">All review statuses</option>
        <option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option>
      </select>
      <select name="active" aria-label="Enabled status" className={input}>
        <option value="">Enabled and disabled</option>
        <option value="yes">Enabled</option><option value="no">Disabled</option>
      </select>
      <select name="emergency" aria-label="Emergency care" className={input}>
        <option value="">Any emergency coverage</option>
        <option value="yes">Emergency care</option><option value="no">No emergency care</option>
      </select>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="duplicates" value="yes" className="accent-teal" /> Potential duplicates
      </label>
      <div className="flex gap-2">
        <button className={button} type="reset" onClick={() => apply({})}>Reset</button>
        <button className={button + ' bg-ink text-white flex items-center justify-center gap-2 flex-1'}><Search size={15} /> Search</button>
      </div>
    </form>
  );
}

function Details({ id, close, changed }) {
  const dialog = useRef(null);
  const [h, setHospital] = useState(null);
  const [matches, setMatches] = useState([]);
  const [action, setAction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { dialog.current.scrollTop = 0; }, [action]);
  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    const controller = new AbortController();
    api.get('/api/admin/hospitals/' + id, { signal: controller.signal })
      .then(res => setHospital(res.data))
      .catch(() => {
        if (!controller.signal.aborted) setError('Unable to load this hospital. Close and refresh the results.');
      });
    api.get('/api/admin/quality/compare/' + id, { signal: controller.signal })
      .then(({ data }) => setMatches(data)).catch(() => {});
    return () => { controller.abort(); modal.close(); };
  }, [id]);

  async function confirm(event) {
    event.preventDefault();
    const data = { ...Object.fromEntries(new FormData(event.currentTarget)), revision: h.revision };
    setBusy(true);
    setError('');
    try {
      const res = await api.request({
        url: action === 'correct' ? '/api/hospitals/' + id + '/edit' : '/api/admin/' + action + '/' + id,
        method: action === 'delete' ? 'delete' : 'put', data,
      });
      changed(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not confirm the action. Refresh the directory before retrying.');
      setBusy(false);
    }
  }

  const [lng, lat] = h?.location?.coordinates || [];
  const owner = h?.submittedBy;
  return (
    <dialog ref={dialog} aria-label="Hospital details" onCancel={e => { e.preventDefault(); if (!busy) close(); }}
      className="m-auto w-[94vw] max-w-2xl max-h-[88dvh] rounded-2xl bg-white text-ink backdrop:bg-black/50">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-white border-b border-l3 p-5">
        <h2 className="font-bold text-lg break-words">{h?.name || 'Hospital details'}</h2>
        <button disabled={busy} onClick={close} aria-label="Close"><X size={20} /></button>
      </header>
      <div className="p-5 space-y-4 text-sm break-words">
        {!h && !error && <p>Loading hospital…</p>}
        {h && !action && <>
          <p className="font-semibold capitalize">{h.status} · {h.isActive === false ? 'Disabled' : 'Enabled'}</p>
          {h.disabledReason && <p className="rounded-lg p-3 bg-red-bg text-red-dark">{h.disabledReason}</p>}
          {h.coverImage && <img alt="Hospital exterior" className="max-h-44 rounded-lg" src={h.coverImage} />}
          <p>{h.address} · {h.district || 'District unavailable'}<br/>{validPhone(h.phone) ? h.phone : 'Contact unavailable'}</p>
          <p>{h.categories?.join(', ')} · {h.isEmergency ? 'Emergency care' : 'No emergency care'} · {h.ratingCount || 0} ratings</p>
          {h.is24x7 ? <p>Open 24/7</p> : <ul>{h.operatingHours?.map(hour =>
            <li key={hour.day}>{hour.day} · {hour.isOpen ? hour.openTime + ' – ' + hour.closeTime : 'Closed'}</li>
          )}</ul>}
          <p>Submitted by {owner ? owner.name + ' · ' + owner.email : 'Unknown'}. {owner?.managedHospital === id ? 'Linked to this administrator.' : 'No linked manager on the submitter account.'}</p>
          {Number.isFinite(lat) && Number.isFinite(lng) && <>
            <MapView hospitals={[h]} centerLat={lat} centerLng={lng} zoom={15} height="210px" />
            <p>Latitude {lat} · Longitude {lng}</p>
          </>}
          {h.review && <p className="capitalize">Update · {h.review.state}</p>}
          <ChangeList hospital={h} />
          <History hospital={h} />
          {matches.length > 1 && <section className="space-y-2">
            <h3 className="font-bold">Matching name and address ({matches.length}, up to 100 shown)</h3>
            {Number.isFinite(lat) && Number.isFinite(lng) && <MapView hospitals={matches.filter(m => m.location?.coordinates?.every(Number.isFinite))} centerLat={lat} centerLng={lng} zoom={12} height="240px" />}
            {matches.map(m => {
              const [otherLng, otherLat] = m.location?.coordinates || [];
              const distance = [lat, lng, otherLat, otherLng].every(Number.isFinite) ? calculateDistance(lat, lng, otherLat, otherLng) : null;
              return <div key={m._id} className="border border-l3 rounded-lg p-3">
                <strong>{m._id === id ? 'Selected listing' : m.name}</strong>
                <p>{m.status} · {m.isActive === false ? 'Disabled' : 'Enabled'}</p>
                <p>{otherLat}, {otherLng} {distance != null && `· ${distance.toFixed(2)} km from selected`}</p>
                <small>{m._id}</small>
              </div>;
            })}
          </section>}
          <div className="flex flex-wrap justify-between gap-2 border-t border-l3 pt-4">
            <button disabled={h.review?.state === 'pending'} className={button} onClick={() => setAction('correct')}>Correct contact / district</button>
            <button className={button + ' bg-ink text-white'} onClick={() => setAction(h.isActive === false ? 'enable' : 'disable')}>
              {h.isActive === false ? 'Enable listing' : 'Disable listing'}
            </button>
            <button className={button + ' text-red-dark'} onClick={() => setAction('delete')}>Delete permanently</button>
          </div>
        </>}
        {action && <form className="space-y-4" onSubmit={confirm}>
          <div className="bg-l1 rounded-xl p-3">
            <strong>{h.address} · {h.district}</strong>
            <p>Latitude {lat} · Longitude {lng}</p>
            <small>Listing ID {h._id}</small>
          </div>
          <p>{action === 'correct' ? 'Submit corrected details for review. Published information stays in place until approval.'
            : action === 'delete' ? 'This permanently removes the listing, ratings, bookmarks and management links. This cannot be undone.'
            : action === 'disable' ? 'Parents will no longer see this listing. Ratings, bookmarks and ownership will be preserved.'
              : 'Only approved listings become visible to parents when enabled.'}</p>
          {action === 'correct' && <>
            <label className="block">Contact number (optional)<input name="phone" className={input} defaultValue={validPhone(h.phone) ? h.phone : ''} /></label>
            <label className="block">District<input name="district" className={input} defaultValue={h.district || ''} required /></label>
          </>}
          {action !== 'enable' && action !== 'correct' && <label className="block">Reason {action === 'disable' && '(visible to the hospital administrator)'}
            <textarea name="reason" className={input} required maxLength={1000} rows={3} />
          </label>}
          {action === 'delete' && <label className="block">Type the exact name to confirm deletion — {h.name}
            <input className={input} name="confirmName" required autoComplete="off" />
          </label>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={button} onClick={() => { setAction(''); setError(''); }}>Cancel</button>
            <button disabled={busy} className={button + (action === 'delete' ? ' bg-red-dark text-white' : ' bg-ink text-white')}>
              {busy ? 'Saving…' : 'Confirm ' + action}
            </button>
          </div>
        </form>}
        {error && <p role="alert" className="text-red-dark">{error}</p>}
      </div>
    </dialog>
  );
}

export default function HospitalDirectory({ activity, quality, onChange }) {
  const [params, setParams] = useState({ page: 1, quality });
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api.get(activity ? '/api/admin/activity' : '/api/admin/all', { params, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (!data.limit) throw new Error('Missing pagination');
        if (data.page > 1 && data.count <= (data.page - 1) * data.limit) {
          setParams({ ...params, page: Math.max(1, Math.ceil(data.count / data.limit)) });
        } else setResult(data);
      }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [params, activity]);
  function load(next, message = '') {
    setError(false);
    setNotice(message);
    setResult(null);
    setParams({ ...next });
  }
  return (
    <section className="max-w-4xl mx-auto space-y-4">
      <div className="flex justify-between gap-3 items-center">
        <h2 className="text-lg font-bold">{activity ? 'Visibility and deletion log' : 'Hospital directory'}</h2>
        <button className={button + ' bg-white'} onClick={() => load(params)}>Refresh</button>
      </div>
      {!activity && <Filters apply={filters => load({ ...filters, quality, page: 1 })} />}
      {params.duplicates && <p className="text-sm">Matching names and addresses can refer to different locations. Compare the coordinates before taking action.</p>}
      {notice && <p role="status" className="text-teal-dark font-semibold">{notice}</p>}
      {error ? <p role="alert">Unable to load results. Refresh to try again.</p> : !result ? <p>Loading…</p> : <>
        <p role="status" className="text-sm text-mid">{result.count.toLocaleString()} {activity ? 'events' : 'hospitals'}</p>
        <div className="rounded-2xl border border-l3 bg-white divide-y divide-l3 overflow-hidden">
          {!result.count && <p className="p-6 text-center">{activity ? 'No actions recorded yet.' : 'No listings match these filters.'}</p>}
          {result.hospitals?.map(h => (
            <button key={h._id} className="w-full flex items-center gap-3 p-4 text-left hover:bg-l1" onClick={() => setSelected(h._id)}>
              <span className="min-w-0 flex-1 break-words">
                <strong>{h.name}</strong>
                <span className="block text-sm text-mid">{h.district} {h.address}</span>
                {h.matches && <span className="text-xs">{h.matches} matching listings · lng, lat {h.location?.coordinates?.join(', ')}</span>}
              </span>
              <span className="text-xs capitalize text-right">{h.status}{h.isActive === false && <strong className="block text-red-dark">Disabled</strong>}</span>
              <ChevronRight size={16} />
            </button>
          ))}
          {result.events?.map(event => (
            <article key={event._id} className="p-4 break-words">
              <strong>{event.name} · {event.action}</strong>
              <p className="text-xs text-mid">{event.actor?.name || 'Former administrator'} · {new Date(event.at).toLocaleString()} · {event.hospital}</p>
              <p className="text-sm">{event.reason}</p>
            </article>
          ))}
        </div>
        {result.count > result.limit && <div className="flex items-center justify-between text-sm">
          <button className={button} disabled={result.page === 1} onClick={() => load({ ...params, page: result.page - 1 })}>Previous</button>
          {result.page} / {Math.ceil(result.count / result.limit)}
          <button className={button} disabled={result.page * result.limit >= result.count} onClick={() => load({ ...params, page: result.page + 1 })}>Next</button>
        </div>}
      </>}
      {selected && <Details id={selected} close={() => setSelected(null)} changed={message => { setSelected(null); load(params, message); onChange?.(); }} />}
    </section>
  );
}
