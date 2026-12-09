import type { Finding, RepoFile, RepoMeta } from '../schemas';
import { createFinding, isTestFilePath } from './helpers';

const SOURCE_EXT_RE = /\.(ts|tsx|js|jsx|py)$/i;
const TEST_FRAMEWORK_NAMES = ['vitest', 'jest', 'mocha', '@playwright/test', 'cypress', 'pytest'];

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
        fixHint: 'Add unit tests (e.g., tests/*.test.ts with Vitest or tests/test_*.py with pytest).',
      }),
    );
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
