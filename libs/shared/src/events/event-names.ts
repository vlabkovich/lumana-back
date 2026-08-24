/**
 * Const object instead of enum (per project guidelines).
 * These are the Redis pub/sub channel + event "type" values shared
 * between Service A (publisher) and Service B (subscriber).
 */
export const EVENT_TYPES = {
  IMAGES_FETCHED: 'images.fetched',
  FILE_UPLOADED: 'file.uploaded',
  IMAGES_INGESTED: 'images.ingested',
  SEARCH_EXECUTED: 'search.executed',
} as const;

export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];

export interface ServiceEvent<TPayload = Record<string, unknown>> {
  type: EventType;
  service: 'service-a';
  timestamp: string;
  payload: TPayload;
}

export const REDIS_EVENTS_CHANNEL = 'service-a-events';
