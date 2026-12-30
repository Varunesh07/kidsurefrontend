import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import { LocateFixed } from 'lucide-react';

function LocationMarker({ position, onPick }) {
  const map = useMapEvents({
    click({ latlng }) {
      onPick({ lat: latlng.lat, lng: latlng.lng });
    },
  });

  useEffect(() => {
    if (position) map.setView(position, map.getZoom());
  }, [map, position]);

  return position && <Marker position={position} />;
}

export default function LocationPicker({ position, onChange, locating, setLocating }) {
  const request = useRef(0);
  const [message, setMessage] = useState('');

  function pick(point) {
    request.current++;
    setLocating(false);
    setMessage('');
    onChange(point);
  }

  function detect() {
    if (!navigator.geolocation) {
      setMessage('Location is unavailable here. Tap the map to place the pin.');
      return;
    }
    const id = ++request.current;
    setMessage('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== request.current) return;
        pick({ lat: coords.latitude, lng: coords.longitude });
        setMessage('Estimated accuracy: ' + Math.ceil(coords.accuracy) + ' m. Check the pin before submitting.');
      },
      (error) => {
        if (id !== request.current) return;
        setLocating(false);
        setMessage(error.code === 1
          ? 'Location access blocked. Allow it in browser settings or tap the map.'
          : 'Could not locate your device. Try again or tap the map.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={detect} disabled={locating}
        className="flex items-center gap-2 rounded-xl border border-teal px-4 py-2 text-sm font-semibold text-teal-dark disabled:opacity-60">
        <LocateFixed size={17} /> {locating ? 'Finding your location...' : 'Use my current location'}
      </button>
      <p role="status" className="text-sm text-mid">
        {message || 'Use your location if you are at the hospital, or tap the map to place the pin.'}
      </p>
      <div className="h-[300px] overflow-hidden rounded-xl border border-l3 relative z-0">
        <MapContainer center={position || [11.0168, 76.9558]} zoom={13}
          style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <LocationMarker position={position} onPick={pick} />
        </MapContainer>
      </div>
      {position && <p className="text-xs text-mid">Latitude {position.lat.toFixed(6)} · Longitude {position.lng.toFixed(6)}</p>}
    </div>
  );
}
