import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { stripVTControlCharacters } from 'node:util';
import { isSensitive } from './privacy.js';

export function readTestOutput(path) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size > 1024 * 1024 || isSensitive(realpathSync(path))) {
    throw Error('Choose a regular, non-sensitive test log up to 1 MiB. Symlinks are not supported.');
  }
  const bytes = readFileSync(path);
  if (bytes.includes(0)) throw Error('Test output must be a UTF-8 text file.');
  const text = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
  const stripped = stripVTControlCharacters(text).replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '').trim();
  if (!stripped) throw Error('Test output is empty.');
  return stripped;
}
