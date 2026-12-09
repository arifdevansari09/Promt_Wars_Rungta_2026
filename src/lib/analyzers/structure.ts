/**
 * Code quality (structure) analyzer.
 *
 * Looks for maintainability smells that are cheap to detect textually: missing `.gitignore`
 * or lint config, oversized files and functions, placeholder naming, commented-out code and
 * leftover debug prints. All checks are heuristic and target source extensions only.
 */
import type { Finding, RepoFile, RepoMeta } from '../schemas';
import { createFinding, getLineNumber, isTestFilePath } from './helpers';

/** Extensions analyzed for size, naming and debug-statement rules. */
const CODE_EXT_RE = /\.(ts|tsx|js|jsx|py)$/i;
/** Recognised linter/formatter config basenames (ESLint, Prettier, Ruff, pyproject). */
const LINT_CONFIG_RE =
  /(^\.eslintrc|^eslint\.config\.|^\.prettierrc|^prettier\.config\.|^ruff\.toml$|^pyproject\.toml$)/i;
/** Placeholder identifiers (`a1`, `tmp1`, `data2`, ...) that signal low-quality naming. */
const SHORT_ID_RE = /\b(?:const|let|var)\s+(a1|b1|x1|y1|tmp\d*|foo\d*|bar\d*|data\d*)\b/g;

/**
 * Finds functions longer than 60 lines.
 *
 * Python functions are delimited by indentation, JavaScript/TypeScript functions by brace
 * depth. This is a line-based approximation: it has no parser, so it can miss or merge
 * functions in unusual formatting.
 *
 * @param content Full text of a source file.
 * @returns Name, start line (1-based) and line span of each long function.
 */
function findLongFunctions(content: string): Array<{ name: string; line: number; length: number }> {
  const lines = content.split('\n');
  const results: Array<{ name: string; line: number; length: number }> = [];
  const fnStartRe =
    /(?:function\s+(\w+)|(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|def\s+(\w+)\s*\()/;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const match = fnStartRe.exec(line);
    if (!match) continue;
    const name = match[1] ?? match[2] ?? match[3] ?? 'anonymous';

    if (line.trim().startsWith('def ')) {
      const baseIndent = line.search(/\S/);
      let end = i + 1;
      while (end < lines.length) {
        const cur = lines[end] ?? '';
        if (cur.trim() !== '' && cur.search(/\S/) <= baseIndent) break;
        end += 1;
      }
      if (end - i > 60) {
        results.push({ name, line: i + 1, length: end - i });
      }
    } else if (line.includes('{')) {
      let depth = 0;
      let end = i;
      for (let j = i; j < lines.length; j += 1) {
        const cur = lines[j] ?? '';
        for (const ch of cur) {
          if (ch === '{') depth += 1;
          if (ch === '}') depth -= 1;
        }
        end = j;
        if (depth <= 0) break;
      }
      if (end - i + 1 > 60) {
        results.push({ name, line: i + 1, length: end - i + 1 });
      }
    }
  }
  return results;
}

/**
 * Emits code quality findings CQ001-CQ007.
 *
 * File-level rules skip tests. Variable-naming requires at least two placeholder hits in a
 * file before reporting, to avoid flagging a single legitimate `x1` coordinate.
 *
 * @param files Downloaded files with contents.
 * @param meta Repository metadata; its tree decides `.gitignore`/lint config presence.
 * @returns Findings tagged with the `codeQuality` dimension.
 */
export function analyzeStructure(files: RepoFile[], meta: RepoMeta): Finding[] {
  const findings: Finding[] = [];
  const repoFullName = `${meta.owner}/${meta.name}`;

  const hasGitignore = meta.tree.some((e) => e.path === '.gitignore');
  if (!hasGitignore) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'CQ007',
        dimension: 'codeQuality',
        severity: 'medium',
        title: 'Missing .gitignore file',
        file: null,
        line: null,
        evidence: 'No .gitignore found in repository root',
        explanation: 'Without .gitignore, build artifacts and secret files risk being committed.',
        fixHint: 'Add a .gitignore excluding node_modules, .next, .env*, and build outputs.',
      }),
    );
  }

  const hasLintConfig = meta.tree.some((e) => {
    const base = e.path.split('/').pop() ?? '';
    return LINT_CONFIG_RE.test(base);
  });
  if (!hasLintConfig) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'CQ003',
        dimension: 'codeQuality',
        severity: 'low',
        title: 'No linter or formatter configuration found',
        file: null,
        line: null,
        evidence: 'No ESLint, Prettier, or Ruff config detected',
        explanation: 'Consistent linting and formatting catch bugs early and keep code readable.',
        fixHint: 'Add an ESLint/Prettier or Ruff configuration and run it in CI.',
      }),
    );
  }

  for (const file of files) {
    if (!CODE_EXT_RE.test(file.path) || isTestFilePath(file.path)) continue;
    const lines = file.content.split('\n');

    if (lines.length > 400) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'CQ001',
          dimension: 'codeQuality',
          severity: 'medium',
          title: `Large source file (${lines.length} lines)`,
          file: file.path,
          line: 1,
          evidence: `${file.path} has ${lines.length} lines (> 400)`,
          explanation: 'Very large files are harder to read, test, and maintain.',
          fixHint: 'Split this file into smaller, focused modules.',
        }),
      );
    }

    for (const fn of findLongFunctions(file.content)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'CQ002',
          dimension: 'codeQuality',
          severity: 'medium',
          title: `Long function "${fn.name}" (${fn.length} lines)`,
          file: file.path,
          line: fn.line,
          evidence: `Function ${fn.name} spans ${fn.length} lines (> 60)`,
          explanation: 'Long functions mix responsibilities and are harder to unit-test.',
          fixHint:
            'Extract cohesive helper functions so each function has a single responsibility.',
        }),
      );
    }

    const shortMatches = [...file.content.matchAll(SHORT_ID_RE)];
    if (shortMatches.length >= 2) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'CQ004',
          dimension: 'codeQuality',
          severity: 'low',
          title: 'Non-descriptive variable names',
          file: file.path,
          line: getLineNumber(file.content, shortMatches[0]?.index ?? 0),
          evidence: shortMatches.map((m) => m[1]).join(', '),
          explanation: 'Generic names like tmp1 or a1 obscure intent.',
          fixHint: 'Rename variables to describe the domain values they hold.',
        }),
      );
    }

    let consecutiveCommentLines = 0;
    let commentStartLine = 1;
    for (let i = 0; i < lines.length; i += 1) {
      const trimmed = (lines[i] ?? '').trim();
      // A comment counts as commented-out code only when it contains code punctuation.
      if (trimmed.startsWith('//') && /[;{}()=]/.test(trimmed)) {
        if (consecutiveCommentLines === 0) commentStartLine = i + 1;
        consecutiveCommentLines += 1;
      } else {
        // Five or more consecutive commented code lines are treated as one dead block.
        if (consecutiveCommentLines >= 5) {
          findings.push(
            createFinding({
              repoFullName,
              ruleId: 'CQ005',
              dimension: 'codeQuality',
              severity: 'low',
              title: 'Commented-out code block',
              file: file.path,
              line: commentStartLine,
              evidence: `${consecutiveCommentLines} consecutive commented code lines`,
              explanation:
                'Dead commented code adds noise; git history preserves old implementations.',
              fixHint: 'Delete the commented-out code block.',
            }),
          );
        }
        consecutiveCommentLines = 0;
      }
    }

    const debugMatch = /\b(?:console\.log|print)\s*\(/.exec(file.content);
    if (debugMatch) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'CQ006',
          dimension: 'codeQuality',
          severity: 'low',
          title: 'Debug print statement left in source',
          file: file.path,
          line: getLineNumber(file.content, debugMatch.index),
          evidence: debugMatch[0],
          explanation: 'Leftover debug logs clutter output and can leak internal details.',
          fixHint: 'Remove debug console.log/print calls or use a structured logger.',
        }),
      );
    }
  }

  return findings;
}
