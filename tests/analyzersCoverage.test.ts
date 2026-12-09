import { describe, expect, it } from 'vitest';
import { analyzeA11y, hasUiFiles } from '@/lib/analyzers/a11y';
import { analyzeEfficiency } from '@/lib/analyzers/efficiency';
import { analyzeSecrets } from '@/lib/analyzers/secrets';
import { analyzeStructure } from '@/lib/analyzers/structure';
import type { RepoFile, RepoMeta, RepoTreeEntry } from '@/lib/schemas';

function treeEntry(path: string, size = 100, type: 'blob' | 'tree' = 'blob'): RepoTreeEntry {
  return { path, size, type };
}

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
    tree: [treeEntry('src/index.ts', 200)],
    ...overrides,
  };
}

function makeFile(path: string, content: string): RepoFile {
  return { path, content, size: content.length, truncated: false };
}

/** Metadata with only the files structure checks care about (gitignore + lint config). */
function cleanMeta(overrides: Partial<RepoMeta> = {}): RepoMeta {
  return makeMeta({
    tree: [treeEntry('.gitignore', 20), treeEntry('.eslintrc.json', 30)],
    ...overrides,
  });
}

describe('efficiency analyzer coverage', () => {
  it('flags committed venv directories as critical', () => {
    const findings = analyzeEfficiency([], makeMeta({ tree: [treeEntry('venv/lib/site.py', 10)] }));
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'EF001',
      dimension: 'efficiency',
      severity: 'critical',
      file: 'venv/lib/site.py',
      line: null,
      evidence: 'venv/lib/site.py',
    });
    const dotVenv = analyzeEfficiency([], makeMeta({ tree: [treeEntry('.venv/pyvenv.cfg', 5)] }));
    expect(dotVenv[0]?.ruleId).toBe('EF001');
  });

  it('flags oversized binary assets with their rounded size', () => {
    const meta = makeMeta({ tree: [treeEntry('assets/demo.zip', 600 * 1024)] });
    const findings = analyzeEfficiency([], meta);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'EF002',
      dimension: 'efficiency',
      severity: 'high',
      file: 'assets/demo.zip',
      line: null,
      evidence: 'assets/demo.zip is 600 KB (> 500 KB)',
    });
    expect(findings[0]?.title).toBe('Large asset in repository (600 KB)');
  });

  it('flags a repository approaching the 10 MB limit', () => {
    const findings = analyzeEfficiency([], makeMeta({ sizeKb: 9000 }));
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'EF006',
      dimension: 'efficiency',
      severity: 'medium',
      file: null,
      line: null,
      evidence: 'Size: 9000 KB',
      id: 'EF006:repo:0',
    });
    expect(findings[0]?.title).toBe('Repository size approaching 10 MB (8.8 MB)');
  });

  it('does not flag size warnings at the exact boundaries', () => {
    const meta = makeMeta({
      sizeKb: 8499,
      tree: [treeEntry('src/index.ts', 100), treeEntry('assets/clip.mp4', 500 * 1024)],
    });
    expect(analyzeEfficiency([], meta)).toHaveLength(0);
  });

  it('flags dependency bloat counting dependencies and devDependencies', () => {
    const dependencies = Object.fromEntries(
      Array.from({ length: 20 }, (_, i) => [`dep${i}`, '1.0.0']),
    );
    const devDependencies = Object.fromEntries(
      Array.from({ length: 21 }, (_, i) => [`dev${i}`, '1.0.0']),
    );
    const pkg = makeFile('package.json', JSON.stringify({ dependencies, devDependencies }));
    const findings = analyzeEfficiency([pkg], cleanMeta());
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'EF003',
      dimension: 'efficiency',
      severity: 'medium',
      file: 'package.json',
      line: 1,
      evidence: '41 total dependencies (> 40)',
    });
    expect(findings[0]?.title).toBe('High dependency count (41 packages)');
  });

  it('accepts exactly 40 dependencies and malformed package.json', () => {
    const dependencies = Object.fromEntries(
      Array.from({ length: 40 }, (_, i) => [`dep${i}`, '1.0.0']),
    );
    const okPkg = makeFile('package.json', JSON.stringify({ dependencies }));
    expect(analyzeEfficiency([okPkg], cleanMeta())).toHaveLength(0);

    const brokenPkg = makeFile('package.json', '{ not valid json');
    expect(analyzeEfficiency([brokenPkg], cleanMeta())).toHaveLength(0);
  });

  it('flags deeply nested loops at depth three', () => {
    const content = [
      'for (let i = 0; i < 3; i += 1) {',
      '  for (let j = 0; j < 3; j += 1) {',
      '    for (let k = 0; k < 3; k += 1) {',
      '      total += i + j + k;',
      '    }',
      '  }',
      '}',
    ].join('\n');
    const findings = analyzeEfficiency([makeFile('src/sum.ts', content)], cleanMeta());
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'EF004',
      dimension: 'efficiency',
      severity: 'medium',
      file: 'src/sum.ts',
      line: 3,
      evidence: 'for (let k = 0; k < 3; k += 1) {',
    });
  });

  it('does not flag loops that close before reaching depth three', () => {
    const content = [
      'for (let i = 0; i < 2; i += 1) {',
      '  for (let j = 0; j < 2; j += 1) {',
      '  }',
      '}',
      'for (let k = 0; k < 2; k += 1) {',
      '  total += k;',
      '}',
    ].join('\n');
    expect(analyzeEfficiency([makeFile('src/sum.ts', content)], cleanMeta())).toHaveLength(0);
  });

  it('flags blocking time.sleep inside async Python modules', () => {
    const content = 'import time\n\nasync def run():\n    time.sleep(1)\n';
    const findings = analyzeEfficiency([makeFile('src/worker.py', content)], cleanMeta());
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'EF005',
      dimension: 'efficiency',
      severity: 'high',
      file: 'src/worker.py',
      line: 4,
      evidence: 'time.sleep(',
      title: 'Blocking time.sleep inside async Python module',
    });
  });

  it('ignores sync Python sleep and async modules without sleep', () => {
    const files = [
      makeFile('src/sync_worker.py', 'import time\n\ndef run():\n    time.sleep(1)\n'),
      makeFile('src/async_worker.py', 'async def run():\n    return 1\n'),
    ];
    expect(analyzeEfficiency(files, cleanMeta())).toHaveLength(0);
  });

  it('flags writeFileSync in route handlers but not in other modules', () => {
    const route = makeFile(
      'src/app/api/save/route.ts',
      'import fs from "fs";\nfs.writeFileSync("a", "b");\n',
    );
    const findings = analyzeEfficiency([route], cleanMeta());
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'EF005',
      severity: 'high',
      line: 2,
      evidence: 'writeFileSync(',
    });

    const lib = makeFile('src/lib/cache.ts', 'import fs from "fs";\nfs.readFileSync("a");\n');
    expect(analyzeEfficiency([lib], cleanMeta())).toHaveLength(0);
  });

  it('returns no findings for a lean repository', () => {
    const content = 'export const sum = (a: number, b: number) => a + b;\n';
    expect(analyzeEfficiency([makeFile('src/index.ts', content)], makeMeta())).toHaveLength(0);
  });
});

describe('structure analyzer coverage', () => {
  it('reports a missing lint configuration repo-wide', () => {
    const findings = analyzeStructure([], makeMeta({ tree: [treeEntry('.gitignore', 20)] }));
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'CQ003',
      dimension: 'codeQuality',
      severity: 'low',
      file: null,
      line: null,
      id: 'CQ003:repo:0',
      evidence: 'No ESLint, Prettier, or Ruff config detected',
    });
  });

  it('flags long JavaScript functions by name and line span', () => {
    const body = Array.from({ length: 60 }, (_, i) => `  const v${i} = ${i};`).join('\n');
    const content = `function bigFn() {\n${body}\n}\n`;
    const findings = analyzeStructure([makeFile('src/big.ts', content)], cleanMeta());
    const cq002 = findings.filter((f) => f.ruleId === 'CQ002');
    expect(cq002).toHaveLength(1);
    expect(cq002[0]).toMatchObject({
      dimension: 'codeQuality',
      severity: 'medium',
      file: 'src/big.ts',
      line: 1,
      evidence: 'Function bigFn spans 62 lines (> 60)',
    });
    expect(cq002[0]?.title).toBe('Long function "bigFn" (62 lines)');
  });

  it('flags long arrow functions assigned to consts', () => {
    const body = Array.from({ length: 61 }, (_, i) => `  const v${i} = ${i};`).join('\n');
    const content = `const arrowBig = (a: number) => {\n${body}\n}\n`;
    const findings = analyzeStructure([makeFile('src/arrow.ts', content)], cleanMeta());
    const cq002 = findings.filter((f) => f.ruleId === 'CQ002');
    expect(cq002).toHaveLength(1);
    expect(cq002[0]?.title).toBe('Long function "arrowBig" (63 lines)');
  });

  it('flags long Python functions delimited by indentation', () => {
    const body = Array.from({ length: 62 }, (_, i) => `    value_${i} = ${i}`).join('\n');
    const content = `def long_py():\n${body}\n\nvalue = 1\n`;
    const findings = analyzeStructure([makeFile('src/module.py', content)], cleanMeta());
    const cq002 = findings.filter((f) => f.ruleId === 'CQ002');
    expect(cq002).toHaveLength(1);
    expect(cq002[0]?.title).toBe('Long function "long_py" (64 lines)');
    expect(cq002[0]?.line).toBe(1);
  });

  it('flags two or more placeholder variable names', () => {
    const content = 'const a1 = 1;\nconst tmp2 = 2;\nconst meaningful = 3;\n';
    const findings = analyzeStructure([makeFile('src/names.ts', content)], cleanMeta());
    const cq004 = findings.filter((f) => f.ruleId === 'CQ004');
    expect(cq004).toHaveLength(1);
    expect(cq004[0]).toMatchObject({
      dimension: 'codeQuality',
      severity: 'low',
      line: 1,
      evidence: 'a1, tmp2',
    });
  });

  it('accepts a single placeholder name', () => {
    const content = 'const a1 = 1;\nconst meaningful = 2;\n';
    expect(analyzeStructure([makeFile('src/names.ts', content)], cleanMeta())).toHaveLength(0);
  });

  it('flags five or more consecutive commented-out code lines', () => {
    const content = [
      '// const a = 1;',
      '// const b = 2;',
      '// const c = 3;',
      '// const d = 4;',
      '// const e = 5;',
      'export const live = 1;',
    ].join('\n');
    const findings = analyzeStructure([makeFile('src/dead.ts', content)], cleanMeta());
    const cq005 = findings.filter((f) => f.ruleId === 'CQ005');
    expect(cq005).toHaveLength(1);
    expect(cq005[0]).toMatchObject({
      dimension: 'codeQuality',
      severity: 'low',
      line: 1,
      evidence: '5 consecutive commented code lines',
    });
  });

  it('ignores short comment runs and prose comments', () => {
    const content = [
      '// TODO: tidy this up',
      '// const a = 1;',
      '// const b = 2;',
      'export const live = 1;',
    ].join('\n');
    expect(analyzeStructure([makeFile('src/dead.ts', content)], cleanMeta())).toHaveLength(0);
  });

  it('flags leftover print statements in Python', () => {
    const content = 'def run(value):\n    print(value)\n    return value\n';
    const findings = analyzeStructure([makeFile('src/tool.py', content)], cleanMeta());
    const cq006 = findings.filter((f) => f.ruleId === 'CQ006');
    expect(cq006).toHaveLength(1);
    expect(cq006[0]).toMatchObject({ dimension: 'codeQuality', severity: 'low', line: 2 });
    expect(cq006[0]?.evidence).toBe('print(');
  });

  it('skips test files and non-source files', () => {
    const longBody = Array.from({ length: 450 }, () => 'const x = 1;').join('\n');
    const files = [
      makeFile('tests/big.test.ts', `${longBody}\nconsole.log("debug");`),
      makeFile('README.md', 'print("not source")\n// const a = 1;'),
    ];
    expect(analyzeStructure(files, cleanMeta())).toHaveLength(0);
  });

  it('returns no findings for clean source', () => {
    const content = 'export const add = (a: number, b: number) => a + b;\n';
    expect(analyzeStructure([makeFile('src/util.ts', content)], cleanMeta())).toHaveLength(0);
  });
});

describe('a11y analyzer coverage', () => {
  it('counts UI files present only in the tree', () => {
    const meta = makeMeta({ tree: [treeEntry('src/App.tsx', 200)] });
    expect(hasUiFiles(meta, [])).toBe(true);
    expect(analyzeA11y([], meta)).toHaveLength(0);
  });

  it('skips UI test files entirely', () => {
    const files = [makeFile('tests/Button.test.tsx', '<div onClick={fn}>Click</div>')];
    expect(hasUiFiles(makeMeta(), files)).toBe(true);
    expect(analyzeA11y(files, cleanMeta())).toHaveLength(0);
  });

  it('flags icon-only buttons and empty links', () => {
    const content =
      '<html lang="en"><head><title>App</title></head><body><main>' +
      '<button><svg viewBox="0 0 1 1"><path d="M0 0" /></svg></button>' +
      '<a href="/next"></a>' +
      '</main></body></html>';
    const findings = analyzeA11y([makeFile('src/app/Page.tsx', content)], cleanMeta());
    const ax002 = findings.filter((f) => f.ruleId === 'AX002');
    expect(ax002).toHaveLength(2);
    expect(ax002.map((f) => f.title)).toEqual([
      '<button> has no accessible text or aria-label',
      '<a> has no accessible text or aria-label',
    ]);
    expect(ax002.every((f) => f.severity === 'high')).toBe(true);
    expect(ax002.every((f) => f.dimension === 'accessibility')).toBe(true);
  });

  it('flags unlabeled inputs but ignores hidden inputs', () => {
    const content =
      '<main><input type="text" placeholder="name" />' +
      '<input type="hidden" name="csrf" /></main>';
    const findings = analyzeA11y([makeFile('src/app/Form.tsx', content)], cleanMeta());
    const ax003 = findings.filter((f) => f.ruleId === 'AX003');
    expect(ax003).toHaveLength(1);
    expect(ax003[0]).toMatchObject({
      dimension: 'accessibility',
      severity: 'medium',
      file: 'src/app/Form.tsx',
      line: 1,
      evidence: '<input type="text" placeholder="name" />',
    });
  });

  it('flags documents with <head> but no <title>', () => {
    const content =
      '<html lang="en"><head><meta charset="utf-8" /></head><body><main>Hi</main></body></html>';
    const findings = analyzeA11y([makeFile('src/app/layout.tsx', content)], cleanMeta());
    const ax007 = findings.filter((f) => f.ruleId === 'AX007');
    expect(ax007).toHaveLength(1);
    expect(ax007[0]).toMatchObject({
      dimension: 'accessibility',
      severity: 'low',
      line: 1,
      evidence: '<head> found without <title>',
    });
  });

  it('flags removed focus outlines without a focus-visible replacement', () => {
    const files = [
      makeFile('src/app/Page.tsx', '<main>Hello</main>'),
      makeFile('styles/global.css', 'button {\n  outline: none;\n}\n'),
    ];
    const findings = analyzeA11y(files, cleanMeta());
    const ax008 = findings.filter((f) => f.ruleId === 'AX008');
    expect(ax008).toHaveLength(1);
    expect(ax008[0]).toMatchObject({
      dimension: 'accessibility',
      severity: 'medium',
      file: 'styles/global.css',
      line: 2,
      evidence: 'outline: none',
    });
  });

  it('accepts outline removal paired with :focus-visible', () => {
    const files = [
      makeFile('src/app/Page.tsx', '<main>Hello</main>'),
      makeFile(
        'styles/global.css',
        'a { outline: 0; }\na:focus-visible { outline: 2px solid blue; }\n',
      ),
    ];
    expect(analyzeA11y(files, cleanMeta())).toHaveLength(0);
  });
});

describe('secrets analyzer coverage', () => {
  it('flags committed .env variants but allows example/sample/template files', () => {
    const meta = makeMeta({
      tree: [
        treeEntry('.env'),
        treeEntry('.env.local'),
        treeEntry('config/.env.production'),
        treeEntry('.env.example'),
        treeEntry('.env.sample'),
        treeEntry('.env.template'),
      ],
    });
    const findings = analyzeSecrets([], meta);
    expect(findings.map((f) => f.file)).toEqual(['.env', '.env.local', 'config/.env.production']);
    expect(findings.every((f) => f.ruleId === 'SEC005' && f.severity === 'critical')).toBe(true);
    expect(findings[0]?.dimension).toBe('security');
    expect(findings[0]?.line).toBe(1);
    expect(findings[0]?.evidence).toBe('Committed file: .env');
  });

  it('flags and masks private key headers', () => {
    const content = [
      'const rsa = `-----BEGIN RSA PRIVATE KEY-----',
      'MIIEowIBAAKCAQEA',
      '-----END RSA PRIVATE KEY-----`;',
      'const ssh = "-----BEGIN OPENSSH PRIVATE KEY-----";',
    ].join('\n');
    const findings = analyzeSecrets([makeFile('src/keys.ts', content)], cleanMeta());
    const sec003 = findings.filter((f) => f.ruleId === 'SEC003');
    expect(sec003).toHaveLength(2);
    expect(sec003.map((f) => f.line)).toEqual([1, 4]);
    expect(sec003[0]?.evidence).toBe('----****');
    expect(sec003[0]?.severity).toBe('critical');
    expect(sec003.some((f) => f.evidence.includes('PRIVATE KEY'))).toBe(false);
  });

  it('masks AWS and Google keys in evidence with correct line numbers', () => {
    const fakeAws = 'AKIA' + 'ABCDEFGHIJKLMNOP';
    const fakeGoogle = 'AIza' + 'SyD-1234567890abcdefghijklmnopqrstu';
    const content = `// creds\nconst aws = "${fakeAws}";\nconst google = "${fakeGoogle}";\n`;
    const findings = analyzeSecrets([makeFile('src/config.ts', content)], cleanMeta());
    const aws = findings.find((f) => f.ruleId === 'SEC001');
    const google = findings.find((f) => f.ruleId === 'SEC002');
    expect(aws).toMatchObject({
      dimension: 'security',
      severity: 'critical',
      line: 2,
      evidence: 'Key: AKIA****',
      id: 'SEC001:src/config.ts:2',
    });
    expect(aws?.evidence).not.toContain(fakeAws);
    expect(google).toMatchObject({ severity: 'critical', line: 3, evidence: 'Key: AIza****' });
  });

  it('masks generic secrets and skips placeholders plus env lookups', () => {
    const content = [
      'const apiKey = "sk_live_12345678";',
      "const token: 'ghp_abcdefghijklmn';",
      'const password = "changeme123";',
      'const secret = "process.env.SECRET";',
      'const api_key = "xxxx1234";',
      'const password2 = "shorty";',
    ].join('\n');
    const findings = analyzeSecrets([makeFile('src/env.ts', content)], cleanMeta());
    expect(findings).toHaveLength(2);
    expect(findings[0]).toMatchObject({
      ruleId: 'SEC004',
      dimension: 'security',
      severity: 'high',
      line: 1,
      evidence: 'apiKey = sk_l****',
    });
    expect(findings[0]?.title).toBe('Hardcoded apiKey assignment');
    expect(findings[1]).toMatchObject({ line: 2, evidence: 'token = ghp_****' });
  });

  it('ignores test files and .example files', () => {
    const fakeAws = 'AKIA' + 'ABCDEFGHIJKLMNOP';
    const files = [
      makeFile(
        'tests/config.test.ts',
        `const aws = "${fakeAws}";\nconst apiKey = "sk_live_12345678";`,
      ),
      makeFile('config.example', `const aws = "${fakeAws}";`),
    ];
    expect(analyzeSecrets(files, cleanMeta())).toHaveLength(0);
  });

  it('returns no findings for a clean repository', () => {
    const files = [makeFile('src/index.ts', 'export const name = "preflight";\n')];
    expect(analyzeSecrets(files, cleanMeta())).toHaveLength(0);
  });
});
