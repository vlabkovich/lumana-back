import { createReadStream } from 'node:fs';
import { chain } from 'stream-chain';
import { parser } from 'stream-json';
import { streamArray } from 'stream-json/streamers/StreamArray.js';
import type { PixabayHit } from '@lumana/shared';

/**
 * Async generator that streams a large JSON array file without loading it
 * fully into memory. Backpressure is handled implicitly by the underlying
 * stream-chain/stream-json pipeline combined with `for await` pull-based consumption.
 * `chain()` itself lives in the separate `stream-chain` package, not in `stream-json`.
 */
export async function* parseJsonFile(filePath: string): AsyncGenerator<PixabayHit> {
  const pipeline = chain([createReadStream(filePath), parser(), streamArray()]);

  for await (const { value } of pipeline as AsyncIterable<{ value: PixabayHit }>) {
    yield value;
  }
}