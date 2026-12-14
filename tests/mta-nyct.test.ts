// Subway train ids and tracks live in the NYCT extensions. The feed is
// decoded with `keepCase: true`, so the readers must use the snake_case keys.
// Fixtures are synthetic, encoded with the repo's own embedded proto, and
// decoded through parsePb with fetch stubbed, the way the CLI decodes a feed.
import { afterEach, describe, expect, test } from 'bun:test';
import { getNyctProtobufRoot, parsePb } from '../src/shared/proto.ts';
import { readNyctStop, readNyctTrip } from '../src/mta/nyct.ts';
import { getDirectionLabel } from '../src/mta/client.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

async function decode(feed: Record<string, unknown>): Promise<any> {
  const root = await getNyctProtobufRoot();
  const FeedMessage = root.lookupType('transit_realtime.FeedMessage');
  const bytes = FeedMessage.encode(FeedMessage.fromObject(feed)).finish();
  globalThis.fetch = (async () =>
    new Response(bytes, { status: 200 })) as unknown as typeof fetch;
  return parsePb('https://feed.example.com/subway', root);
}

const header = { gtfs_realtime_version: '1.0', timestamp: 1_700_000_000 };

describe('NYCT extensions on a decoded feed', () => {
  test('a trip update yields its train id, direction and tracks', async () => {
    const feed = await decode({
      header,
      entity: [
        {
          id: '1',
          trip_update: {
            trip: {
              trip_id: 'trip-1',
              route_id: 'A',
              '.transit_realtime.nyct_trip_descriptor': {
                train_id: '1A 0123+ ABC/XYZ',
                is_assigned: true,
                direction: 3,
              },
            },
            stop_time_update: [
              {
                stop_id: 'A15S',
                arrival: { time: 1_700_000_300 },
                '.transit_realtime.nyct_stop_time_update': {
                  scheduled_track: 'A1',
                  actual_track: 'A3',
                },
              },
            ],
          },
        },
      ],
    });

    const tu = feed.entity[0].trip_update;
    expect(readNyctTrip(tu.trip)).toEqual({
      trainId: '1A 0123+ ABC/XYZ',
      direction: 3,
    });
    expect(readNyctStop(tu.stop_time_update[0])).toEqual({
      scheduledTrack: 'A1',
      actualTrack: 'A3',
    });
    expect(getDirectionLabel('A15', readNyctTrip(tu.trip).direction)).toBe(
      'Downtown & Brooklyn',
    );
  });

  test('a vehicle position yields its train id', async () => {
    const feed = await decode({
      header,
      entity: [
        {
          id: '2',
          vehicle: {
            trip: {
              trip_id: 'trip-2',
              route_id: 'A',
              '.transit_realtime.nyct_trip_descriptor': {
                train_id: '1A 0456+ DEF/UVW',
                direction: 1,
              },
            },
            stop_id: 'A15N',
          },
        },
      ],
    });

    expect(readNyctTrip(feed.entity[0].vehicle.trip)).toEqual({
      trainId: '1A 0456+ DEF/UVW',
      direction: 1,
    });
  });

  test('a message with no NYCT extension still parses and reads empty', async () => {
    const feed = await decode({
      header,
      entity: [
        {
          id: '3',
          trip_update: {
            trip: { trip_id: 'trip-3', route_id: 'A' },
            stop_time_update: [
              { stop_id: 'A15N', arrival: { time: 1_700_000_600 } },
            ],
          },
        },
      ],
    });

    const tu = feed.entity[0].trip_update;
    expect(tu.trip.route_id).toBe('A');
    expect(tu.stop_time_update[0].stop_id).toBe('A15N');
    expect(readNyctTrip(tu.trip)).toEqual({ trainId: '', direction: null });
    expect(readNyctStop(tu.stop_time_update[0])).toEqual({
      scheduledTrack: '',
      actualTrack: '',
    });
    // No extension direction: the label falls back to the stop id suffix.
    expect(getDirectionLabel('A15N', null)).toBe('Uptown & The Bronx');
  });

  test('missing trip or stop update reads empty', () => {
    expect(readNyctTrip(undefined)).toEqual({ trainId: '', direction: null });
    expect(readNyctStop(undefined)).toEqual({
      scheduledTrack: '',
      actualTrack: '',
    });
  });
});
