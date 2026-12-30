import MapView from './MapView';

const labels = {
  name: 'Clinic name', address: 'Address', district: 'City or district', phone: 'Phone', coverImage: 'Cover photo',
  location: 'Location', categories: 'Departments', operatingHours: 'Opening hours',
  isEmergency: 'Emergency care', is24x7: 'Open 24/7',
};

function Value({ field, value, hospital }) {
  if (value == null || value === '') return 'None';
  if (field === 'location') {
    const [lng, lat] = value.coordinates;
    return <>
      <MapView hospitals={[{ ...hospital, location: value }]} centerLat={lat} centerLng={lng} zoom={15} height="170px" />
      <small>{lat}, {lng}</small>
    </>;
  }
  if (field === 'coverImage') return <img src={value} alt="Clinic cover" className="rounded-lg w-full" />;
  if (field === 'operatingHours') return value.length ? value.map(hour =>
    <div key={hour.day}>{hour.day} {hour.isOpen ? hour.openTime + ' – ' + hour.closeTime : 'Closed'}</div>
  ) : 'None';
  if (Array.isArray(value)) return value.join(', ') || 'None';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return value;
}

export function ChangeList({ hospital }) {
  const review = hospital.review;
  if (!review?.changes) return null;
  return (
    <section className="space-y-3 my-4 text-sm">
      <h4 className="font-bold text-ink">
        {review.priority && <span className="text-red-dark">Priority review · </span>}
        Proposed changes · {new Date(review.submittedAt).toLocaleString()}
      </h4>
      {Object.entries(review.changes).map(([field, value]) => (
        <div key={field} className="overflow-hidden rounded-xl border border-l3">
          <h5 className="px-3 py-2 font-bold bg-l1">{labels[field]}</h5>
          <div className="grid sm:grid-cols-2 break-words">
            <div className="min-w-0 p-3">
              <div className="mb-1 text-xs font-semibold text-mid">Published</div>
              <Value field={field} value={hospital[field]} hospital={hospital} />
            </div>
            <div className="min-w-0 bg-teal/10 p-3">
              <div className="mb-1 text-xs font-semibold text-teal-dark">Proposed</div>
              <Value field={field} value={value} hospital={hospital} />
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

export function History({ hospital }) {
  if (!hospital?.history?.length) return null;
  return (
    <details className="my-4 text-sm text-mid">
      <summary className="cursor-pointer font-semibold">Review history</summary>
      {hospital.history.slice().reverse().map(entry => (
        <div className="py-2 border-b border-l3 break-words" key={entry.revision}>
          <strong className="capitalize">{entry.action}</strong> · {new Date(entry.at).toLocaleString()}
          {entry.fields?.length > 0 && <p>{entry.fields.map(key => labels[key]).join(', ')}</p>}
          {entry.reason && <p>{entry.reason}</p>}
        </div>
      ))}
    </details>
  );
}
