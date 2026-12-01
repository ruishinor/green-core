// Reconstruct the exact archived offline test fixture. Binary parts are an intake
// transport workaround, not an operational map-download format. No network required.
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const partsDir = fileURLToPath(new URL('../test-assets/basemap/', import.meta.url));
const output = fileURLToPath(new URL('../apps/web/public/basemap/lillestrom.pmtiles', import.meta.url));
const expected = 'c4f4d55433b1724321277a9d2c42c7910b112d6eea3674ead1e0d12a85274ac9';
const manifest = JSON.parse(readFileSync(join(partsDir, 'manifest.json'), 'utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
if (manifest.format !== 'green-core-test-basemap-parts@1' || manifest.sha256 !== expected || manifest.size !== 4623647 || manifest.parts.length !== 12) throw Error('Unexpected test basemap manifest');
const chunks = manifest.parts.map((part, index) => {
  if (part.filename !== `lillestrom.part-${String(index).padStart(2, '0')}`) throw Error('Invalid part sequence');
  const bytes = readFileSync(join(partsDir, part.filename));
  if (bytes.length !== part.size || sha(bytes) !== part.sha256) throw Error(`Corrupt basemap part: ${part.filename}`);
  return bytes;
});
const bytes = Buffer.concat(chunks);
if (bytes.length !== manifest.size || sha(bytes) !== expected) throw Error('Reconstructed basemap does not match the original');
if (existsSync(output)) {
  if (sha(readFileSync(output)) !== expected) throw Error(`Unexpected existing map: ${output}. Inspect it and remove only the generated fixture before retrying.`);
  console.log(`Offline test basemap already verified: ${expected}`);
} else {
  mkdirSync(dirname(output), { recursive: true });
  const temp = `${output}.${randomUUID()}.tmp`;
  try { writeFileSync(temp, bytes, { flag: 'wx' }); renameSync(temp, output); }
  finally { rmSync(temp, { force: true }); }
  console.log(`Reconstructed and verified offline test basemap: ${bytes.length} bytes, SHA-256 ${expected}`);
}
