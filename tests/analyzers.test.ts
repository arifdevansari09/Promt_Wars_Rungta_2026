import { describe, expect, it } from 'vitest';
import { runStaticAnalyzers } from '@/lib/analyzers';
import { analyzeSecrets } from '@/lib/analyzers/secrets';
import { analyzeDangerousApis } from '@/lib/analyzers/dangerousApis';
import { analyzeStructure } from '@/lib/analyzers/structure';
import { analyzeEfficiency } from '@/lib/analyzers/efficiency';
import { analyzeTesting } from '@/lib/analyzers/testing';
import { analyzeA11y, hasUiFiles } from '@/lib/analyzers/a11y';
import { analyzeReadiness, buildReadinessChecklist } from '@/lib/analyzers/readiness';
import type { RepoFile, RepoMeta } from '@/lib/schemas';

function makeMeta(overrides: Partial<RepoMeta> = {}): RepoMeta {
  return {
    owner: 'acme',
    name: 'demo',
    branch: 'main',
    sha: 'abc1234',
    sizeKb: 120,
    branchCount: 1,
    language: 'TypeScript',
    isPrivate: false,
    hasOversizedRepo: false,
    tree: [
      { path: '.gitignore', type: 'blob', size: 20 },
      { path: '.eslintrc.json', type: 'blob', size: 30 },
      { path: '.github/workflows/ci.yml', type: 'blob', size: 100 },
      { path: 'README.md', type: 'blob', size: 500 },
      { path: 'LICENSE', type: 'blob', size: 200 },
      { path: 'package.json', type: 'blob', size: 200 },
      { path: 'src/index.ts', type: 'blob', size: 200 },
      { path: 'tests/index.test.ts', type: 'blob', size: 200 },
    ],
    ...overrides,
  };
}

const CLEAN_README: RepoFile = {
  path: 'README.md',
  size: 500,
  truncated: false,
  content:
    '# Demo\n\nA clean project for testing.\n\n## Setup\n\nRun `npm install` and `npm run dev` to start the server. Run `npm test` to execute the test suite. '.repeat(
      3,
    ),
};

const CLEAN_PKG: RepoFile = {
  path: 'package.json',
  size: 200,
  truncated: false,
  content: JSON.stringify({
    name: 'demo',
    scripts: { test: 'vitest run' },
    devDependencies: { vitest: '^2.0.0' },
  }),
};

describe('secrets analyzer', () => {
  it('detects and masks hardcoded AWS/Google keys and committed .env', () => {
    const meta = makeMeta({
      tree: [...makeMeta().tree, { path: '.env', type: 'blob', size: 50 }],
    });
    const fakeAws = 'AKIA' + 'IOSFODNN7EXAMPLE';
    const fakeGoogle = 'AIza' + 'SyD-1234567890abcdefghijklmnopqrstu';
    const files: RepoFile[] = [
      {
        path: 'src/config.ts',
        size: 100,
        truncated: false,
        content: `const aws = "${fakeAws}";\nconst g = "${fakeGoogle}";`,
      },
    ];
    const findings = analyzeSecrets(files, meta);
    expect(findings.some((f) => f.ruleId === 'SEC005')).toBe(true);
    const awsFinding = findings.find((f) => f.ruleId === 'SEC001');
    expect(awsFinding?.evidence).toContain('AKIA****');
    expect(awsFinding?.evidence).not.toContain(fakeAws);
    expect(findings.some((f) => f.ruleId === 'SEC002')).toBe(true);
  });

  it('ignores placeholder secrets and .env.example', () => {
    const meta = makeMeta({
      tree: [...makeMeta().tree, { path: '.env.example', type: 'blob', size: 20 }],
    });
    const files: RepoFile[] = [
      {
        path: 'src/config.ts',
        size: 50,
        truncated: false,
        content: 'const apiKey = "your_api_key_here";',
      },
    ];
    expect(analyzeSecrets(files, meta)).toHaveLength(0);
  });
});

describe('dangerousApis analyzer', () => {
  it('flags eval, dangerouslySetInnerHTML, and plain http://', () => {
    const files: RepoFile[] = [
      {
        path: 'src/app.tsx',
        size: 120,
        truncated: false,
        content:
          'eval("1+1");\nconst el = <div dangerouslySetInnerHTML={{__html: x}} />;\nconst url = "http://api.example.com/v1";',
      },
    ];
    const findings = analyzeDangerousApis(files, makeMeta());
    expect(findings.map((f) => f.ruleId)).toEqual(['SEC010', 'SEC011', 'SEC014']);
  });

  it('allows localhost http:// and safe code', () => {
    const files: RepoFile[] = [
      {
        path: 'src/app.ts',
        size: 80,
        truncated: false,
        content: 'const local = "http://localhost:3000";\nconst ok = JSON.parse("{}");',
      },
    ];
    expect(analyzeDangerousApis(files, makeMeta())).toHaveLength(0);
  });
});

describe('structure analyzer', () => {
  it('flags missing .gitignore, console.log, and large files', () => {
    const meta = makeMeta({ tree: [{ path: 'src/index.ts', type: 'blob', size: 100 }] });
    const longContent = Array.from({ length: 405 }, () => 'const ok = 1;').join('\n');
    const files: RepoFile[] = [
      {
        path: 'src/index.ts',
        size: 100,
        truncated: false,
        content: `${longContent}\nconsole.log("hi");`,
      },
    ];
    const findings = analyzeStructure(files, meta);
    expect(findings.some((f) => f.ruleId === 'CQ007')).toBe(true);
    expect(findings.some((f) => f.ruleId === 'CQ001')).toBe(true);
    expect(findings.some((f) => f.ruleId === 'CQ006')).toBe(true);
  });

  it('passes clean structure', () => {
    const files: RepoFile[] = [
      {
        path: 'src/index.ts',
        size: 40,
        truncated: false,
        content: 'export const sum = (a: number, b: number) => a + b;',
      },
    ];
    expect(analyzeStructure(files, makeMeta())).toHaveLength(0);
  });
});

describe('efficiency analyzer', () => {
  it('flags committed node_modules and sync I/O in route handler', () => {
    const meta = makeMeta({
      tree: [...makeMeta().tree, { path: 'node_modules/pkg/index.js', type: 'blob', size: 10 }],
    });
    const files: RepoFile[] = [
      {
        path: 'src/app/api/analyze/route.ts',
        size: 100,
        truncated: false,
        content: 'import fs from "fs";\nexport function GET() { return fs.readFileSync("a"); }',
      },
    ];
    const findings = analyzeEfficiency(files, meta);
    expect(findings.some((f) => f.ruleId === 'EF001')).toBe(true);
    expect(findings.some((f) => f.ruleId === 'EF005')).toBe(true);
  });

  it('passes clean efficiency', () => {
    expect(analyzeEfficiency([CLEAN_PKG], makeMeta())).toHaveLength(0);
  });
});

describe('testing analyzer', () => {
  it('flags missing tests and missing test script', () => {
    const meta = makeMeta({
      tree: [{ path: 'src/index.ts', type: 'blob', size: 100 }],
    });
    const pkg: RepoFile = {
      path: 'package.json',
      size: 50,
      truncated: false,
      content: JSON.stringify({ name: 'demo', scripts: {} }),
    };
    const findings = analyzeTesting([pkg], meta);
    expect(findings.some((f) => f.ruleId === 'TS001')).toBe(true);
    expect(findings.some((f) => f.ruleId === 'TS005')).toBe(true);
  });

  it('passes when tests, framework, and CI exist', () => {
    expect(analyzeTesting([CLEAN_PKG], makeMeta())).toHaveLength(0);
  });
});

describe('a11y analyzer', () => {
  it('marks non-UI repos as not applicable', () => {
    const meta = makeMeta({ tree: [{ path: 'main.py', type: 'blob', size: 100 }] });
    expect(hasUiFiles(meta, [])).toBe(false);
    expect(analyzeA11y([], meta)).toHaveLength(0);
  });

  it('flags missing alt, html lang, and clickable div', () => {
    const files: RepoFile[] = [
      {
        path: 'src/app/page.tsx',
        size: 200,
        truncated: false,
        content: '<html><body><img src="a.png" /><div onClick={fn}>Click</div></body></html>',
      },
    ];
    const findings = analyzeA11y(files, makeMeta());
    expect(findings.some((f) => f.ruleId === 'AX001')).toBe(true);
    expect(findings.some((f) => f.ruleId === 'AX004')).toBe(true);
    expect(findings.some((f) => f.ruleId === 'AX005')).toBe(true);
    expect(findings.some((f) => f.ruleId === 'AX006')).toBe(true);
  });

  it('passes accessible UI', () => {
    const files: RepoFile[] = [
      {
        path: 'src/app/page.tsx',
        size: 200,
        truncated: false,
        content:
          '<html lang="en"><head><title>App</title></head><body><main><img src="a.png" alt="Logo" /><button type="button">Go</button></main></body></html>',
      },
    ];
    expect(analyzeA11y(files, makeMeta())).toHaveLength(0);
  });
});

describe('readiness analyzer', () => {
  it('flags multiple branches and >= 10 MB repo', () => {
    const meta = makeMeta({ branchCount: 3, sizeKb: 11000 });
    const findings = analyzeReadiness([CLEAN_README], meta);
    expect(findings.some((f) => f.ruleId === 'RD006')).toBe(true);
    expect(findings.some((f) => f.ruleId === 'RD007')).toBe(true);
  });

  it('builds readiness checklist accurately', () => {
    const checks = buildReadinessChecklist([CLEAN_README], makeMeta());
    expect(checks.every((c) => c.passed)).toBe(true);
  });

  it('runs all static analyzers together', () => {
    const findings = runStaticAnalyzers([CLEAN_README, CLEAN_PKG], makeMeta());
    // Only informational RD008 reminder
    expect(findings.every((f) => f.severity === 'info')).toBe(true);
  });
});
