import { validateContent } from './validate';

const problems = await validateContent();

if (problems.length > 0) {
  console.error(`Content validation found ${String(problems.length)} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
} else {
  console.log('Content is valid.');
}
