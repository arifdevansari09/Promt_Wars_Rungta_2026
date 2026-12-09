/**
 * Submission readiness analyzer.
 *
 * Verifies the non-code requirements of the hackathon brief: public repository, exactly one
 * branch, size under 10 MB, README with setup steps, LICENSE and a `.git` submission link.
 * Produces both a boolean checklist for the UI and matching findings for scoring.
 */
import type { Finding, ReadinessCheck, RepoFile, RepoMeta } from '../schemas';
import { createFinding } from './helpers';

/**
 * Detects setup/run keywords in README content.
 *
 * Keyword matching is intentionally loose: a README that mentions any of these terms in a
 * heading or code fence is assumed to include instructions.
 */
const RUN_INSTRUCTIONS_RE =
  /\b(install|npm run|npm test|python|pip install|setup|usage|getting started)\b/i;

/**
 * Builds the human-facing readiness checklist shown on the report.
 *
 * When a README exists in the tree but its content was not downloaded, it is treated as
 * present (only the keyword check is skipped). The `.git` suffix check is advisory, so it
 * always passes and exists purely to surface the correct submission URL.
 *
 * @param files Downloaded files with contents.
 * @param meta Repository metadata.
 * @returns Ordered checks, one per submission requirement.
 */
export function buildReadinessChecklist(files: RepoFile[], meta: RepoMeta): ReadinessCheck[] {
  const readmeFile = files.find((f) => /^readme(\.md)?$/i.test(f.path.split('/').pop() ?? ''));
  const hasReadme = Boolean(readmeFile) || meta.tree.some((e) => /^readme(\.md)?$/i.test(e.path));
  const hasLicense = meta.tree.some((e) => /^license(\.md|\.txt)?$/i.test(e.path));
  const singleBranch = meta.branchCount === 1;
  const under10Mb = meta.sizeKb < 10240;

  return [
    {
      key: 'public',
      label: 'Public repository',
      passed: !meta.isPrivate,
      detail: !meta.isPrivate ? 'Repository is publicly accessible.' : 'Repository is private.',
    },
    {
      key: 'single_branch',
      label: 'Exactly 1 branch',
      passed: singleBranch,
      detail: singleBranch
        ? `1 branch detected (${meta.branch}).`
        : `${meta.branchCount} branches detected; keep exactly 1 branch.`,
    },
    {
      key: 'size_limit',
      label: 'Repository size under 10 MB',
      passed: under10Mb,
      detail: `${(meta.sizeKb / 1024).toFixed(2)} MB (${meta.sizeKb} KB).`,
    },
    {
      key: 'git_suffix',
      label: 'Submission link ends with .git',
      passed: true,
      detail: `Use https://github.com/${meta.owner}/${meta.name}.git when submitting.`,
    },
    {
      key: 'readme',
      label: 'README present with setup instructions',
      passed: hasReadme && (!readmeFile || RUN_INSTRUCTIONS_RE.test(readmeFile.content)),
      detail: hasReadme
        ? 'README found in repository.'
        : 'Add a README.md with setup, run, and architecture details.',
    },
    {
      key: 'license',
      label: 'LICENSE file present',
      passed: hasLicense,
      detail: hasLicense ? 'LICENSE file found.' : 'Consider adding an open-source LICENSE.',
    },
  ];
}

/**
 * Emits readiness findings RD001-RD008.
 *
 * RD008 (verify the `.git` suffix) is informational and unconditional: static analysis
 * cannot see the submission form, so the finding is a reminder rather than a defect.
 *
 * @param files Downloaded files with contents.
 * @param meta Repository metadata.
 * @returns Findings tagged with the `readiness` dimension.
 */
export function analyzeReadiness(files: RepoFile[], meta: RepoMeta): Finding[] {
  const findings: Finding[] = [];
  const repoFullName = `${meta.owner}/${meta.name}`;

  const readmeFile = files.find((f) => /^readme(\.md)?$/i.test(f.path.split('/').pop() ?? ''));
  const readmeInTree = meta.tree.some((e) => /^readme(\.md)?$/i.test(e.path));

  if (!readmeFile && !readmeInTree) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'RD001',
        dimension: 'readiness',
        severity: 'high',
        title: 'Missing README file',
        file: null,
        line: null,
        evidence: 'No README.md found in repository',
        explanation: 'A clear README explains the problem, setup, and architecture to judges.',
        fixHint: 'Create README.md with problem statement, features, setup, env vars, and tests.',
      }),
    );
  } else if (readmeFile) {
    if (readmeFile.content.trim().length < 300) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'RD002',
          dimension: 'readiness',
          severity: 'medium',
          title: 'README is too brief (< 300 characters)',
          file: readmeFile.path,
          line: 1,
          evidence: `README length: ${readmeFile.content.trim().length} chars`,
          explanation: 'Short READMEs often miss setup steps, env vars, and architecture context.',
          fixHint: 'Expand README.md with setup instructions, scripts, and architecture notes.',
        }),
      );
    }
    if (!RUN_INSTRUCTIONS_RE.test(readmeFile.content)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'RD003',
          dimension: 'readiness',
          severity: 'medium',
          title: 'README missing run/setup instructions',
          file: readmeFile.path,
          line: 1,
          evidence: 'No install/run/setup keywords detected in README',
          explanation: 'Evaluators and users need clear steps to run the project locally.',
          fixHint: 'Add a Setup & Running Locally section to README.md.',
        }),
      );
    }
  }

  const hasLicense = meta.tree.some((e) => /^license(\.md|\.txt)?$/i.test(e.path));
  if (!hasLicense) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'RD004',
        dimension: 'readiness',
        severity: 'low',
        title: 'Missing LICENSE file',
        file: null,
        line: null,
        evidence: 'No LICENSE file detected',
        explanation: 'Adding a standard license clarifies reuse rights.',
        fixHint: 'Add an MIT LICENSE file to the repository root.',
      }),
    );
  }

  if (meta.branchCount !== 1) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'RD006',
        dimension: 'readiness',
        severity: 'high',
        title: `Repository has ${meta.branchCount} branches (must be exactly 1)`,
        file: null,
        line: null,
        evidence: `Branch count: ${meta.branchCount}`,
        explanation: 'Hackathon submission rules require exactly 1 branch.',
        fixHint: 'Delete extra branches on GitHub so only main remains.',
      }),
    );
  }

  if (meta.sizeKb >= 10240) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'RD007',
        dimension: 'readiness',
        severity: 'critical',
        title: `Repository size exceeds 10 MB (${(meta.sizeKb / 1024).toFixed(1)} MB)`,
        file: null,
        line: null,
        evidence: `Size: ${meta.sizeKb} KB (>= 10240 KB)`,
        explanation: 'Repositories >= 10 MB are rejected by submission checks.',
        fixHint: 'Remove large assets or binaries and rewrite git history if needed.',
      }),
    );
  }

  findings.push(
    createFinding({
      repoFullName,
      ruleId: 'RD008',
      dimension: 'readiness',
      severity: 'info',
      title: 'Verify submission URL ends with .git',
      file: null,
      line: null,
      evidence: `https://github.com/${meta.owner}/${meta.name}.git`,
      explanation: 'Submission forms reject browser URLs without the .git suffix.',
      fixHint: `Submit https://github.com/${meta.owner}/${meta.name}.git in the form.`,
    }),
  );

  return findings;
}
