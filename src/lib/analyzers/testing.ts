/**
 * Testing analyzer.
 *
 * Checks whether tests exist, whether a runnable test framework is configured, whether the
 * test-to-source ratio is healthy, and whether CI runs the suite. Counts come from the full
 * git tree, not only the downloaded sample.
 */
import type { Finding, RepoFile, RepoMeta } from '../schemas';
import { createFinding, isTestFilePath } from './helpers';

/** Extensions counted as source files when computing the test ratio. */
const SOURCE_EXT_RE = /\.(ts|tsx|js|jsx|py)$/i;
/** Dependency names that count as a configured test runner. */
const TEST_FRAMEWORK_NAMES = ['vitest', 'jest', 'mocha', '@playwright/test', 'cypress', 'pytest'];

/**
 * Emits testing findings TS001-TS005.
 *
 * `package.json` and `requirements.txt`/`pyproject.toml` are inspected only if downloaded.
 * The presence of any test file is enough to consider a framework present, so TS002 fires
 * only for repositories with no visible testing signal at all.
 *
 * @param files Downloaded files with contents (used to read manifests).
 * @param meta Repository metadata; its tree drives file counting and CI detection.
 * @returns Findings tagged with the `testing` dimension.
 */
export function analyzeTesting(files: RepoFile[], meta: RepoMeta): Finding[] {
  const findings: Finding[] = [];
  const repoFullName = `${meta.owner}/${meta.name}`;

  const testFiles = meta.tree.filter((e) => e.type === 'blob' && isTestFilePath(e.path));
  const sourceFiles = meta.tree.filter(
    (e) =>
      e.type === 'blob' &&
      SOURCE_EXT_RE.test(e.path) &&
      !isTestFilePath(e.path) &&
      !e.path.startsWith('node_modules/'),
  );

  if (testFiles.length === 0) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'TS001',
        dimension: 'testing',
        severity: 'high',
        title: 'No test files found',
        file: null,
        line: null,
        evidence: '0 test files detected in repository tree',
        explanation: 'Automated tests prevent regressions and directly raise the Testing score.',
        fixHint:
          'Add unit tests (e.g., tests/*.test.ts with Vitest or tests/test_*.py with pytest).',
      }),
    );
    // Roughly one test file per five source files is the minimum considered healthy.
  } else if (sourceFiles.length > 0 && testFiles.length / sourceFiles.length < 0.2) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'TS003',
        dimension: 'testing',
        severity: 'low',
        title: 'Low test-to-source file ratio',
        file: null,
        line: null,
        evidence: `${testFiles.length} test file(s) vs ${sourceFiles.length} source file(s)`,
        explanation: 'Test coverage appears sparse relative to the codebase size.',
        fixHint: 'Add unit tests for core business logic and edge cases.',
      }),
    );
  }

  const pkgFile = files.find((f) => f.path === 'package.json');
  const pyReq = files.find((f) => f.path === 'requirements.txt' || f.path === 'pyproject.toml');
  let hasFramework = testFiles.length > 0;

  if (pkgFile) {
    try {
      const parsed = JSON.parse(pkgFile.content) as {
        scripts?: Record<string, string>;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const allDeps = { ...parsed.dependencies, ...parsed.devDependencies };
      if (TEST_FRAMEWORK_NAMES.some((name) => name in allDeps)) {
        hasFramework = true;
      }
      if (!parsed.scripts?.test) {
        findings.push(
          createFinding({
            repoFullName,
            ruleId: 'TS005',
            dimension: 'testing',
            severity: 'medium',
            title: 'Missing "test" script in package.json',
            file: 'package.json',
            line: 1,
            evidence: 'package.json scripts.test is undefined',
            explanation: 'CI and evaluators look for a standard npm test script.',
            fixHint: 'Add "test": "vitest run" (or jest) to scripts in package.json.',
          }),
        );
      }
    } catch {
      // Ignore malformed package.json
    }
  }

  if (pyReq && /pytest|unittest/i.test(pyReq.content)) {
    hasFramework = true;
  }

  if (!hasFramework) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'TS002',
        dimension: 'testing',
        severity: 'medium',
        title: 'No test framework configured',
        file: null,
        line: null,
        evidence: 'No Vitest, Jest, or Pytest dependency detected',
        explanation: 'A configured test runner enables fast local and CI verification.',
        fixHint: 'Install Vitest (JS/TS) or pytest (Python) and add a configuration file.',
      }),
    );
  }

  const hasCiWorkflow = meta.tree.some(
    (e) => e.path.startsWith('.github/workflows/') && /\.(yml|yaml)$/i.test(e.path),
  );
  if (!hasCiWorkflow) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'TS004',
        dimension: 'testing',
        severity: 'low',
        title: 'No GitHub Actions CI workflow found',
        file: null,
        line: null,
        evidence: 'No .github/workflows/*.yml file detected',
        explanation: 'CI workflows prove tests and builds run automatically on every push.',
        fixHint: 'Add .github/workflows/ci.yml running lint, typecheck, test, and build.',
      }),
    );
  }

  return findings;
}
