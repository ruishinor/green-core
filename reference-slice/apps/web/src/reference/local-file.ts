import { verifiedPackBytes, type PackIdentity } from "../offline-pack.ts";
import { AreaError } from "./area.ts";

/** A bounded UTF-8 header followed by exactly one payload. Snapshot the
 * checked bytes so reopening never depends on a path or a file handle. */
export async function readFileParts<T extends PackIdentity>(
  file: Blob, headerBytes: number, maximum: number, parse: (raw: unknown) => T, signal: AbortSignal,
) {
  signal.throwIfAborted();
  // SHA-256 of the exact header bytes follows the LF. The header
  // itself binds the payload hash. Neither digest identifies a publisher.
  const digestLength = 32;
  if (!file.size || file.size > headerBytes + 1 + digestLength + maximum) throw new AreaError("file");
  const prefix = new Uint8Array(await file.slice(0,headerBytes+1+digestLength).arrayBuffer());
  const lf = prefix.indexOf(10);
  if (lf <= 0 || lf > headerBytes) throw new AreaError("file");
  const offset = lf + 1 + digestLength;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", prefix.subarray(0,lf)));
  if (digest.some((v,i) => v !== prefix[lf+1+i])) throw new AreaError("file");
  const header = parse(JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(prefix.subarray(0,lf))));
  if (header.size > maximum || file.size !== offset + header.size) throw new AreaError("file");
  signal.throwIfAborted();
  const bytes = await verifiedPackBytes(new Response(file.slice(offset)), header);
  if (!bytes) throw new AreaError("file");
  signal.throwIfAborted();
  return {header, preamble:prefix.slice(0,offset), bytes};
}
