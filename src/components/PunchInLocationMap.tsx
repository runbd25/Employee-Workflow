import React, { useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  InfoWindow,
  useMap,
} from '@vis.gl/react-google-maps';
import { AttendanceRecord, Employee } from '../types';
import {
  DEFAULT_MAP_CENTER,
  PunchLocation,
  buildGoogleMapsPlaceUrl,
  formatAccuracy,
  formatCoords,
  getLocationFromAttendanceRecord,
} from '../utils/locationUtils';
import { formatTime12Hour } from '../utils/attendanceUtils';
import { EmployeeAvatar } from './EmployeeAvatar';
import {
  MapPin,
  ExternalLink,
  Navigation,
  Clock,
  AlertCircle,
  Crosshair,
  X,
} from 'lucide-react';

interface PunchInLocationMapProps {
  employees: Employee[];
  todayRecords: AttendanceRecord[];
  todayDate: string;
  quotaExceeded?: boolean;
  onOpenAttendance: () => void;
}

interface CheckInPinItem {
  record: AttendanceRecord;
  employee: Employee;
  location?: PunchLocation;
}

function getInitials(name: string): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface MapViewportControllerProps {
  pins: CheckInPinItem[];
  boundsKey: string;
  selectedPin?: CheckInPinItem;
}

const MapViewportController: React.FC<MapViewportControllerProps> = ({
  pins,
  boundsKey,
  selectedPin,
}) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const validPins = pins.filter((p): p is CheckInPinItem & { location: PunchLocation } =>
      Boolean(p.location)
    );
    if (validPins.length === 0) {
      map.setCenter(DEFAULT_MAP_CENTER);
      map.setZoom(12);
      return;
    }
    if (validPins.length === 1) {
      map.setCenter({ lat: validPins[0].location.lat, lng: validPins[0].location.lng });
      map.setZoom(15);
      return;
    }
    const mapsApi = (window as unknown as {
      google?: {
        maps?: {
          LatLngBounds?: new () => {
            extend: (latLng: { lat: number; lng: number }) => void;
          };
        };
      };
    }).google?.maps;
    if (mapsApi?.LatLngBounds) {
      const bounds = new mapsApi.LatLngBounds();
      validPins.forEach((pin) => {
        bounds.extend({ lat: pin.location.lat, lng: pin.location.lng });
      });
      map.fitBounds(bounds as Parameters<typeof map.fitBounds>[0], {
        top: 48,
        right: 48,
        bottom: 48,
        left: 48,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, boundsKey]);

  useEffect(() => {
    if (!map || !selectedPin?.location) return;
    map.panTo({ lat: selectedPin.location.lat, lng: selectedPin.location.lng });
    const currentZoom = map.getZoom();
    if (typeof currentZoom === 'number' && currentZoom < 14) {
      map.setZoom(15);
    }
  }, [
    map,
    selectedPin?.employee.id,
    selectedPin?.location?.lat,
    selectedPin?.location?.lng,
  ]);

  return null;
};

export const PunchInLocationMap: React.FC<PunchInLocationMapProps> = ({
  employees,
  todayRecords,
  todayDate,
  quotaExceeded = false,
  onOpenAttendance,
}) => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);

  // Build plain dictionary (never use JS `new Map()` inside a file importing `@vis.gl/react-google-maps`'s `Map`)
  const employeeById = useMemo(() => {
    const dict: Record<string, Employee> = {};
    employees.forEach((emp) => {
      dict[emp.id] = emp;
    });
    return dict;
  }, [employees]);

  const checkInItems = useMemo<CheckInPinItem[]>(() => {
    const eligible: CheckInPinItem[] = [];
    todayRecords.forEach((record) => {
      if (record.status !== 'Present' && record.status !== 'Late') return;
      const employee = employeeById[record.employeeId];
      if (!employee) return;
      const location = getLocationFromAttendanceRecord(record);
      eligible.push({ record, employee, location });
    });

    // Show GPS-tracked check-ins first, then newest check-in time first
    return eligible.sort((a, b) => {
      const aHas = a.location ? 1 : 0;
      const bHas = b.location ? 1 : 0;
      if (aHas !== bHas) return bHas - aHas;
      return (b.record.checkInTime || '').localeCompare(a.record.checkInTime || '');
    });
  }, [todayRecords, employeeById]);

  const gpsPins = useMemo(
    () =>
      checkInItems.filter((item): item is CheckInPinItem & { location: PunchLocation } =>
        Boolean(item.location)
      ),
    [checkInItems]
  );

  const boundsKey = useMemo(
    () =>
      gpsPins
        .map((p) => `${p.employee.id}:${p.location.lat.toFixed(6)},${p.location.lng.toFixed(6)}`)
        .join('|'),
    [gpsPins]
  );

  const selectedPin = useMemo(() => {
    if (!selectedEmployeeId) return undefined;
    return gpsPins.find((p) => p.employee.id === selectedEmployeeId);
  }, [gpsPins, selectedEmployeeId]);

  // Clear stale selection if employee disappears from GPS pins
  useEffect(() => {
    if (selectedEmployeeId && !gpsPins.some((p) => p.employee.id === selectedEmployeeId)) {
      setSelectedEmployeeId(null);
    }
  }, [gpsPins, selectedEmployeeId]);

  const canRenderMap = Boolean(apiKey) && !quotaExceeded;

  return (
    <section
      aria-label="Live Punch-In Locations"
      className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight">
              Live Punch-In Locations
            </h3>
          </div>
          <p className="text-xs text-slate-500 pl-9">
            Mobile GPS locations captured when staff punch in today ({todayDate})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pl-9 sm:pl-0 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md tabular-nums">
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span>{gpsPins.length} with GPS</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200/80 px-2.5 py-1 rounded-md tabular-nums">
            <span>{checkInItems.length} checked in</span>
          </span>
        </div>
      </div>

      {/* Responsive 12-Col Map + Staff List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Interactive Google Map (8 Columns on Desktop) */}
        <div className="lg:col-span-8 relative h-[320px] sm:h-[380px] rounded-xl overflow-hidden border border-slate-200/90 bg-slate-100">
          {canRenderMap ? (
            <APIProvider apiKey={apiKey} language="en" region="BD">
              <Map
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                defaultCenter={DEFAULT_MAP_CENTER}
                defaultZoom={12}
                gestureHandling="greedy"
                streetViewControl={false}
                mapTypeControl={false}
                fullscreenControl={true}
                className="w-full h-full"
              >
                <MapViewportController
                  pins={gpsPins}
                  boundsKey={boundsKey}
                  selectedPin={selectedPin}
                />

                {gpsPins.map((pin) => {
                  const isLate = pin.record.status === 'Late';
                  const isSelected = selectedEmployeeId === pin.employee.id;
                  return (
                    <AdvancedMarker
                      key={pin.employee.id}
                      position={{ lat: pin.location.lat, lng: pin.location.lng }}
                      title={`${pin.employee.name} — ${pin.record.status}`}
                      onClick={() => setSelectedEmployeeId(pin.employee.id)}
                    >
                      <div
                        className={`relative flex items-center justify-center w-9 h-9 rounded-full border-2 border-white shadow-md font-semibold text-xs text-white transition-transform cursor-pointer ${
                          isLate ? 'bg-amber-500' : 'bg-emerald-600'
                        } ${isSelected ? 'scale-125 ring-4 ring-indigo-500/35 z-20' : 'hover:scale-110'}`}
                      >
                        {getInitials(pin.employee.name)}
                      </div>
                    </AdvancedMarker>
                  );
                })}

                {selectedPin && (
                  <InfoWindow
                    position={{ lat: selectedPin.location.lat, lng: selectedPin.location.lng }}
                    pixelOffset={[0, -24]}
                    headerDisabled={true}
                    maxWidth={240}
                    onCloseClick={() => setSelectedEmployeeId(null)}
                  >
                    <div className="w-[184px] sm:w-[220px] max-w-full box-border p-0.5 space-y-2 text-slate-900 overflow-hidden">
                      <div className="flex items-start justify-between gap-1.5 min-w-0">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <EmployeeAvatar
                            name={selectedPin.employee.name}
                            avatarUrl={selectedPin.employee.avatarUrl}
                            sizeClass="w-7 h-7 sm:w-8 sm:h-8 shrink-0"
                            textSizeClass="text-[10px]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {selectedPin.employee.name}
                            </p>
                            <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                              {selectedPin.employee.role}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedEmployeeId(null)}
                          aria-label="Close location popup"
                          className="w-5 h-5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`font-semibold px-2 py-0.5 rounded-md ${
                            selectedPin.record.status === 'Late'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {selectedPin.record.status}
                        </span>
                        {selectedPin.record.checkInTime && (
                          <span className="inline-flex items-center gap-1 font-mono text-slate-600 tabular-nums">
                            <Clock className="w-3 h-3" />
                            <span>{formatTime12Hour(selectedPin.record.checkInTime)}</span>
                          </span>
                        )}
                        {selectedPin.location.accuracy && (
                          <span className="text-slate-500 font-mono tabular-nums">
                            {formatAccuracy(selectedPin.location.accuracy)}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] font-mono text-slate-600 tabular-nums bg-slate-50 px-2 py-1 rounded border border-slate-200/80">
                        {formatCoords(selectedPin.location.lat, selectedPin.location.lng)}
                      </p>

                      <a
                        href={buildGoogleMapsPlaceUrl(
                          selectedPin.location.lat,
                          selectedPin.location.lng
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Open in Google Maps</span>
                      </a>
                    </div>
                  </InfoWindow>
                )}
              </Map>
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 bg-slate-50 space-y-2.5">
              <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
                <AlertCircle className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                {quotaExceeded
                  ? 'Map preview paused due to quota limit'
                  : 'Google Maps key not found on this host'}
              </p>
              <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                {quotaExceeded ? (
                  'You can still review all punch-in coordinates and open each staff member’s location directly in Google Maps from the list beside this panel.'
                ) : (
                  <>
                    Google Maps works in AI Studio preview, and for external hosts (like Vercel /{' '}
                    <span className="font-mono text-slate-700">staff.runbd.org</span>), add{' '}
                    <span className="font-mono font-semibold text-slate-700">
                      VITE_GOOGLE_MAPS_API_KEY
                    </span>{' '}
                    to Environment Variables and redeploy. You can still open saved GPS links from
                    the staff list.
                  </>
                )}
              </p>
            </div>
          )}

          {canRenderMap && gpsPins.length === 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
              <div className="bg-white/95 backdrop-blur-xs border border-slate-200/90 shadow-sm rounded-lg px-3.5 py-2 inline-flex items-center gap-2 text-xs text-slate-700">
                <Navigation className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>
                  No live GPS punch-ins recorded today yet. Staff mobile check-ins will appear here.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Synced Staff Punch-In List (4 Columns on Desktop) */}
        <div className="lg:col-span-4 flex flex-col border border-slate-200/80 rounded-xl bg-slate-50/40 overflow-hidden max-h-[380px]">
          <div className="px-4 py-3 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
            <span className="text-xs font-semibold text-slate-800">
              Today&apos;s Checked-In Staff
            </span>
            <button
              type="button"
              onClick={onOpenAttendance}
              className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer whitespace-nowrap"
            >
              Attendance &rarr;
            </button>
          </div>

          {checkInItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-2">
              <MapPin className="w-6 h-6 text-slate-300" />
              <p className="text-xs font-semibold text-slate-700">No check-ins yet today</p>
              <p className="text-[11px] text-slate-500 max-w-[200px]">
                When employees punch in from their phone, their live GPS pin appears here.
              </p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200/70">
              {checkInItems.map((item) => {
                const isSelected = selectedEmployeeId === item.employee.id;
                const isLate = item.record.status === 'Late';
                const hasGps = Boolean(item.location);

                return (
                  <div
                    key={item.record.id}
                    className={`p-3 transition-colors ${
                      isSelected ? 'bg-indigo-50/70' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        disabled={!hasGps}
                        onClick={() => hasGps && setSelectedEmployeeId(item.employee.id)}
                        className={`flex-1 flex items-start gap-2.5 text-left min-w-0 ${
                          hasGps ? 'cursor-pointer' : 'cursor-default opacity-80'
                        }`}
                      >
                        <EmployeeAvatar
                          name={item.employee.name}
                          avatarUrl={item.employee.avatarUrl}
                          sizeClass="w-8 h-8 shrink-0"
                          textSizeClass="text-[11px]"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {item.employee.name}
                            </p>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                                isLate
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200/80'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                              }`}
                            >
                              {item.record.status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                            {item.record.checkInTime && (
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>{formatTime12Hour(item.record.checkInTime)}</span>
                              </span>
                            )}
                            {item.location ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span>
                                  {formatAccuracy(item.location.accuracy) || 'GPS captured'}
                                </span>
                              </span>
                            ) : (
                              <span className="text-slate-400">No GPS</span>
                            )}
                          </div>

                          {item.location && (
                            <p className="text-[10px] font-mono text-slate-400 truncate tabular-nums">
                              {formatCoords(item.location.lat, item.location.lng)}
                            </p>
                          )}
                        </div>
                      </button>

                      {item.location && (
                        <a
                          href={buildGoogleMapsPlaceUrl(item.location.lat, item.location.lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open ${item.employee.name}'s punch-in location in Google Maps`}
                          aria-label={`Open ${item.employee.name}'s punch-in location in Google Maps`}
                          className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-600 text-slate-500 flex items-center justify-center shrink-0 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
