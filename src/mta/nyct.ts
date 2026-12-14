// ---------------------------------------------------------------------------
// NYCT subway extension readers
//
// The NYCT root in shared/proto.ts is parsed with `keepCase: true`, so a
// decoded message carries the extensions under their snake_case proto names
// (`.transit_realtime.nyct_trip_descriptor`, `.transit_realtime.nyct_stop_time_update`)
// and their inner fields as `train_id`, `scheduled_track` and so on.
// ---------------------------------------------------------------------------

export const NYCT_TRIP_KEY = '.transit_realtime.nyct_trip_descriptor';
export const NYCT_STOP_KEY = '.transit_realtime.nyct_stop_time_update';

export interface NyctTripInfo {
  trainId: string;
  direction: number | null;
}

export interface NyctStopInfo {
  scheduledTrack: string;
  actualTrack: string;
}

/** Train id and direction from a decoded TripDescriptor, empty when absent. */
export function readNyctTrip(trip: any): NyctTripInfo {
  const ext = trip?.[NYCT_TRIP_KEY] ?? {};
  return {
    trainId: ext.train_id || '',
    direction: ext.direction ?? null,
  };
}

/** Scheduled and actual track from a decoded StopTimeUpdate, empty when absent. */
export function readNyctStop(stu: any): NyctStopInfo {
  const ext = stu?.[NYCT_STOP_KEY] ?? {};
  return {
    scheduledTrack: ext.scheduled_track || '',
    actualTrack: ext.actual_track || '',
  };
}
