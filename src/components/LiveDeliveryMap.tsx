import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { SERAI_NAURANG_CENTER } from '../data/catalog';
import { Language, Order, Rider } from '../types';

interface LatLng {
  lat: number;
  lng: number;
}

interface RouteOverlayProps {
  origin: LatLng | null;
  destination: LatLng | null;
  onDistanceCalculated?: (distanceKm: number, durationMins: number) => void;
}

const RouteOverlay: React.FC<RouteOverlayProps> = ({
  origin,
  destination,
  onDistanceCalculated,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastKeyRef = useRef<string | null>(null);
  const onDistRef = useRef(onDistanceCalculated);

  useEffect(() => {
    onDistRef.current = onDistanceCalculated;
  });

  const originKey = origin ? `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}` : '';
  const destKey = destination ? `${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}` : '';

  useEffect(() => {
    if (!originKey || !destKey || !routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      return;
    }

    const requestKey = `${originKey}->${destKey}`;
    if (lastKeyRef.current === requestKey) return;
    lastKeyRef.current = requestKey;

    let cancelled = false;
    const [oLat, oLng] = originKey.split(',').map(Number);
    const [dLat, dLng] = destKey.split(',').map(Number);

    const request: google.maps.routes.ComputeRoutesRequest = {
      origin: { lat: oLat, lng: oLng },
      destination: { lat: dLat, lng: dLng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    routesLib.Route.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled) return;
        polylinesRef.current.forEach((p) => p.setMap(null));
        polylinesRef.current = [];
        if (!routes || routes.length === 0) return;

        const route = routes[0];
        const lines = route.createPolylines();
        lines.forEach((line: google.maps.Polyline) => {
          line.setOptions({
            strokeColor: '#16a34a',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          line.setMap(map);
        });
        polylinesRef.current = lines;

        if (route.distanceMeters && onDistRef.current) {
          const km = Math.round((route.distanceMeters / 1000) * 10) / 10;
          const mins = Math.max(1, Math.round((route.durationMillis ?? 0) / 60000));
          onDistRef.current(km, mins);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};

interface RiderMarkerProps {
  rider: Rider;
  lang: Language;
}

const RiderMarkerItem: React.FC<RiderMarkerProps> = ({ rider, lang }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: rider.lat, lng: rider.lng }}
        onClick={() => setOpen(true)}
        title={`${rider.name} (${rider.vehicleType})`}
      >
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full shadow-md border-2 text-xs font-bold text-white cursor-pointer ${
            rider.active ? 'bg-emerald-600 border-white' : 'bg-slate-500 border-white'
          }`}
        >
          <span>{rider.vehicleType === 'rickshaw' ? '🛺' : '🏍️'}</span>
          <span className="max-w-[90px] truncate">{rider.name.split(' ')[0]}</span>
        </div>
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={220}>
          <div className="p-1 text-slate-900">
            <p className="font-bold text-sm">{rider.name}</p>
            <p className="text-xs text-slate-600 mt-0.5">
              {rider.vehicleType === 'rickshaw'
                ? lang === 'ur'
                  ? 'رکشہ ڈلیوری'
                  : 'Rickshaw Delivery'
                : lang === 'ur'
                ? 'موٹر سائیکل ڈلیوری'
                : 'Motorcycle Delivery'}
            </p>
            <p className="text-xs font-medium text-emerald-700 mt-1">{rider.phone}</p>
            <a
              href={`tel:${rider.phone.replace(/\s+/g, '')}`}
              className="inline-block mt-2 text-xs font-semibold text-white bg-emerald-600 px-2.5 py-1 rounded-lg"
            >
              {lang === 'ur' ? 'کال کریں' : 'Call Rider'}
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface LiveDeliveryMapProps {
  lang: Language;
  mode: 'picker' | 'customer_tracking' | 'fleet';
  selectedLocation?: LatLng;
  onSelectLocation?: (loc: LatLng) => void;
  onRouteDistance?: (km: number, mins: number) => void;
  trackedOrder?: Order | null;
  riders?: Rider[];
  activeOrders?: Order[];
  heightClass?: string;
}

export const LiveDeliveryMap: React.FC<LiveDeliveryMapProps> = ({
  lang,
  mode,
  selectedLocation,
  onSelectLocation,
  onRouteDistance,
  trackedOrder,
  riders = [],
  activeOrders = [],
  heightClass = 'h-[320px] sm:h-[380px] lg:h-[440px]',
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const center: LatLng =
    mode === 'customer_tracking' && trackedOrder?.riderLat && trackedOrder?.riderLng
      ? { lat: trackedOrder.riderLat, lng: trackedOrder.riderLng }
      : mode === 'customer_tracking' && trackedOrder
      ? { lat: trackedOrder.deliveryLat, lng: trackedOrder.deliveryLng }
      : selectedLocation ?? SERAI_NAURANG_CENTER;

  if (!apiKey) {
    return (
      <div
        className={`${heightClass} w-full rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center p-6 text-center`}
      >
        <p className="text-sm text-slate-600">
          {lang === 'ur'
            ? 'گوگل میپس API کلید دستیاب نہیں ہے۔'
            : 'Google Maps API key is not configured.'}
        </p>
      </div>
    );
  }

  return (
    <div className={`${heightClass} w-full rounded-2xl overflow-hidden border border-slate-200 shadow-xs bg-slate-100`}>
      <GoogleMap
        defaultCenter={center}
        defaultZoom={13}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        disableDefaultUI={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
        onClick={(ev) => {
          if (mode === 'picker' && onSelectLocation && ev.detail.latLng) {
            onSelectLocation({
              lat: ev.detail.latLng.lat,
              lng: ev.detail.latLng.lng,
            });
          }
        }}
      >
        {/* Serai Naurang Hub Marker */}
        <AdvancedMarker
          position={SERAI_NAURANG_CENTER}
          title="Serai Naurang Delivery Hub"
        >
          <Pin background="#16a34a" borderColor="#14532d" glyphColor="#ffffff" />
        </AdvancedMarker>

        {/* Picker Mode: Customer Selected Dropoff Pin + Route */}
        {mode === 'picker' && selectedLocation && (
          <>
            <AdvancedMarker
              position={selectedLocation}
              title={lang === 'ur' ? 'ڈلیوری کی جگہ' : 'Delivery Dropoff'}
            >
              <Pin background="#dc2626" borderColor="#7f1d1d" glyphColor="#ffffff" />
            </AdvancedMarker>
            <RouteOverlay
              origin={SERAI_NAURANG_CENTER}
              destination={selectedLocation}
              onDistanceCalculated={onRouteDistance}
            />
          </>
        )}

        {/* Customer Tracking Mode: ONLY Assigned Rider + Customer Destination */}
        {mode === 'customer_tracking' && trackedOrder && (
          <>
            <AdvancedMarker
              position={{ lat: trackedOrder.deliveryLat, lng: trackedOrder.deliveryLng }}
              title={trackedOrder.deliveryAddress}
            >
              <Pin background="#dc2626" borderColor="#7f1d1d" glyphColor="#ffffff" />
            </AdvancedMarker>

            {trackedOrder.riderLat != null && trackedOrder.riderLng != null && (
              <>
                <AdvancedMarker
                  position={{ lat: trackedOrder.riderLat, lng: trackedOrder.riderLng }}
                  title={trackedOrder.assignedRiderName ?? 'Assigned Rider'}
                >
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-lg border-2 border-white">
                    <span>
                      {trackedOrder.assignedRiderVehicle === 'rickshaw' ? '🛺' : '🏍️'}
                    </span>
                    <span>{trackedOrder.assignedRiderName ?? 'Rider'}</span>
                  </div>
                </AdvancedMarker>
                <RouteOverlay
                  origin={{ lat: trackedOrder.riderLat, lng: trackedOrder.riderLng }}
                  destination={{ lat: trackedOrder.deliveryLat, lng: trackedOrder.deliveryLng }}
                />
              </>
            )}
          </>
        )}

        {/* Fleet Mode (Admin & Rider): All Riders Live Locations + Active Orders */}
        {mode === 'fleet' && (
          <>
            {riders.map((rider) => (
              <RiderMarkerItem key={rider.id} rider={rider} lang={lang} />
            ))}
            {activeOrders
              .filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
              .map((order) => (
                <AdvancedMarker
                  key={order.id}
                  position={{ lat: order.deliveryLat, lng: order.deliveryLng }}
                  title={`Order: ${order.customerName} (${order.deliveryAddress})`}
                >
                  <Pin background="#f59e0b" borderColor="#92400e" glyphColor="#ffffff" scale={0.9} />
                </AdvancedMarker>
              ))}
          </>
        )}
      </GoogleMap>
    </div>
  );
};
