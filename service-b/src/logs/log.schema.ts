import type { EventType } from '@lumana/shared';

/**
 * Document persisted in the "logs" collection of Service B for every
 * event received from Service A over the Redis Pub/Sub channel.
 */
export interface LogDocument {
  type: EventType;
  service: string;
  timestamp: Date;
  payload: Record<string, unknown>;
  receivedAt: Date;
}
