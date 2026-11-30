import { useEffect } from 'react';
import { Circle, CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

interface LocationPickerProps {
  latitude: number;
  longitude: number;
  radius: number;
  onChange: (latitude: number, longitude: number) => void;
}

function MapEvents({ onChange }: Pick<LocationPickerProps, 'onChange'>) {
  useMapEvents({
    click(event) {
      onChange(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function KeepCentered({ latitude, longitude }: Pick<LocationPickerProps, 'latitude' | 'longitude'>) {
  const map = useMap();

  useEffect(() => {
    map.setView([latitude, longitude], map.getZoom(), { animate: false });
  }, [latitude, longitude, map]);

  return null;
}

export function LocationPicker({ latitude, longitude, radius, onChange }: LocationPickerProps) {
  const center: [number, number] = [latitude, longitude];

  return (
    <MapContainer
      center={center}
      zoom={16}
      scrollWheelZoom={false}
      className="location-map h-64 w-full rounded-xl border border-border z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapEvents onChange={onChange} />
      <KeepCentered latitude={latitude} longitude={longitude} />
      <Circle
        center={center}
        radius={radius}
        pathOptions={{ color: 'hsl(var(--primary))', fillColor: 'hsl(var(--primary))', fillOpacity: 0.14, weight: 2 }}
      />
      <CircleMarker
        center={center}
        radius={7}
        pathOptions={{ color: 'hsl(var(--primary-foreground))', fillColor: 'hsl(var(--primary))', fillOpacity: 1, weight: 3 }}
      />
    </MapContainer>
  );
}
