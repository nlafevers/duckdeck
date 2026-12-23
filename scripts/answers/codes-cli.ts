import { createTesterCode } from '../../src/game/tester-code';
import { addCodes, readFolderArgument } from './folder';

const folder = readFolderArgument('npm run answers:codes -- <folder> [how many]');
const count = Number(process.argv[3] ?? 1);
if (!Number.isInteger(count) || count < 1 || count > 100) {
  console.error('Ask for 1 to 100 codes.');
  process.exit(1);
}
const codes = Array.from({ length: count }, createTesterCode);
const file = await addCodes(folder, codes);
console.log(`${codes.join('\n')}\n\nAdded to ${file}. Give each tester a code of their own.`);
