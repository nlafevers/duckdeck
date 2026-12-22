import { formatContentReport } from '../../src/content/report';
import { loadContent } from './load';

const { library, problems } = await loadContent();

if (problems.length > 0) {
  console.error('Content does not match its schemas. Run "npm run content:validate" for details.');
  process.exitCode = 1;
} else {
  console.log(formatContentReport(library));
}
