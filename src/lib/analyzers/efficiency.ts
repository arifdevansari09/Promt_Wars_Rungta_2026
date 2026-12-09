/**
 * Efficiency analyzer.
 *
 * Covers repository-level weight (committed dependency directories, oversized assets, near
 * size limits, dependency count) and per-file runtime hazards (blocking I/O in request
 * handlers, blocking sleeps in async Python, deeply nested loops).
 */
import type { Finding, RepoFile, RepoMeta } from '../schemas';
import { createFinding, getLineNumber } from './helpers';

/**
 * Runs all efficiency checks EF001-EF006.
 *
 * Repository-level checks read only the metadata tree; per-file checks read downloaded
 * contents. Findings have no line number when the issue is a whole file or repository.
 *
 * @param files Downloaded files with contents.
 * @param meta Repository metadata (tree, size, file count source).
 * @returns Findings tagged with the `efficiency` dimension.
 */
export function analyzeEfficiency(files: RepoFile[], meta: RepoMeta): Finding[] {
  const findings: Finding[] = [];
  const repoFullName = `${meta.owner}/${meta.name}`;

  const committedVendor = meta.tree.find(
    (e) =>
      e.path.startsWith('node_modules/') ||
      e.path.startsWith('venv/') ||
      e.path.startsWith('.venv/'),
  );
  if (committedVendor) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'EF001',
        dimension: 'efficiency',
        severity: 'critical',
        title: 'Committed dependency directory (node_modules or venv)',
        file: committedVendor.path,
        line: null,
        evidence: committedVendor.path,
        explanation: 'Committing dependencies bloats repository size and breaks portability.',
        fixHint: 'Remove node_modules/venv from git tracking and add them to .gitignore.',
      }),
    );
  }

  for (const entry of meta.tree) {
    // 500 KB per asset: above this, binaries usually belong in external storage.
    if (entry.type === 'blob' && entry.size > 500 * 1024) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'EF002',
          dimension: 'efficiency',
          severity: 'high',
          title: `Large asset in repository (${Math.round(entry.size / 1024)} KB)`,
          file: entry.path,
          line: null,
          evidence: `${entry.path} is ${Math.round(entry.size / 1024)} KB (> 500 KB)`,
          explanation: 'Large assets slow down cloning, builds, and page loads.',
          fixHint: 'Compress or remove large binary assets.',
        }),
      );
    }
  }

  // Warn at ~8.3 MB so there is room to prune before the hard 10 MB (10240 KB) limit.
  if (meta.sizeKb >= 8500) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'EF006',
        dimension: 'efficiency',
        severity: 'medium',
        title: `Repository size approaching 10 MB (${(meta.sizeKb / 1024).toFixed(1)} MB)`,
        file: null,
        line: null,
        evidence: `Size: ${meta.sizeKb} KB`,
        explanation: 'Repositories near or above 10 MB risk failing size limits.',
        fixHint: 'Prune unused assets, build artifacts, or large fixtures.',
      }),
    );
  }

  const pkgFile = files.find((f) => f.path === 'package.json');
  if (pkgFile) {
    try {
      const parsed = JSON.parse(pkgFile.content) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const depCount =
        Object.keys(parsed.dependencies ?? {}).length +
        Object.keys(parsed.devDependencies ?? {}).length;
      if (depCount > 40) {
        findings.push(
          createFinding({
            repoFullName,
            ruleId: 'EF003',
            dimension: 'efficiency',
            severity: 'medium',
            title: `High dependency count (${depCount} packages)`,
            file: 'package.json',
            line: 1,
            evidence: `${depCount} total dependencies (> 40)`,
            explanation:
              'Bloated dependency trees increase install time, bundle size, and attack surface.',
            fixHint: 'Audit and remove unused packages from package.json.',
          }),
        );
      }
    } catch {
      // Ignore malformed package.json
    }
  }

  for (const file of files) {
    const syncMatch = /\b(?:readFileSync|writeFileSync)\s*\(/.exec(file.content);
    if (syncMatch && (file.path.includes('api/') || file.path.includes('route.'))) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'EF005',
          dimension: 'efficiency',
          severity: 'high',
          title: 'Synchronous blocking I/O in request handler',
          file: file.path,
          line: getLineNumber(file.content, syncMatch.index),
          evidence: syncMatch[0],
          explanation:
            'Synchronous file I/O blocks the Node.js event loop under concurrent requests.',
          fixHint: 'Use async fs/promises equivalents instead.',
        }),
      );
    }

    if (file.path.endsWith('.py') && /async\s+def\b/.test(file.content)) {
      const sleepMatch = /\btime\.sleep\s*\(/.exec(file.content);
      if (sleepMatch) {
        findings.push(
          createFinding({
            repoFullName,
            ruleId: 'EF005',
            dimension: 'efficiency',
            severity: 'high',
            title: 'Blocking time.sleep inside async Python module',
            file: file.path,
            line: getLineNumber(file.content, sleepMatch.index),
            evidence: sleepMatch[0],
            explanation: 'time.sleep blocks the asyncio event loop.',
            fixHint: 'Replace time.sleep with await asyncio.sleep.',
          }),
        );
      }
    }

    const lines = file.content.split('\n');
    // Line-based heuristic: each loop header opens a nesting level, each '}' closes one.
    let loopDepth = 0;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? '';
      if (/\b(?:for|while)\s*\(/.test(line)) {
        loopDepth += 1;
        if (loopDepth >= 3) {
          findings.push(
            createFinding({
              repoFullName,
              ruleId: 'EF004',
              dimension: 'efficiency',
              severity: 'medium',
              title: 'Deeply nested loops (depth >= 3)',
              file: file.path,
              line: i + 1,
              evidence: line.trim(),
              explanation: 'Triple-nested loops can cause O(n^3) performance bottlenecks.',
              fixHint: 'Refactor using a Map/Set lookup or flatten the iteration.',
            }),
          );
          break;
        }
      } else if (line.includes('}') && loopDepth > 0) {
        loopDepth -= 1;
      }
    }
  }

  return findings;
}
