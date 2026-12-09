/**
 * Static analyzer entry point.
 *
 * Aggregates all deterministic checks into one pass and re-exports the helpers the report
 * pipeline needs. AI review is intentionally not triggered here.
 */
import type { Finding, RepoFile, RepoMeta } from '../schemas';
import { analyzeA11y, hasUiFiles } from './a11y';
import { analyzeDangerousApis } from './dangerousApis';
import { analyzeEfficiency } from './efficiency';
import { analyzeReadiness, buildReadinessChecklist } from './readiness';
import { analyzeSecrets } from './secrets';
import { analyzeStructure } from './structure';
import { analyzeTesting } from './testing';

/** Re-exported so callers can build the readiness checklist without importing the module. */
export { buildReadinessChecklist, hasUiFiles };

/**
 * Runs every static analyzer and concatenates the findings.
 *
 * Analyzers are pure and independent; the fixed concatenation order only affects tie
 * ordering in the UI, not scores. All findings have `source: 'static'`.
 *
 * @param files Files selected and downloaded from the repository.
 * @param meta Repository metadata shared by every analyzer.
 * @returns Unsorted static findings across all dimensions.
 */
export function runStaticAnalyzers(files: RepoFile[], meta: RepoMeta): Finding[] {
  return [
    ...analyzeSecrets(files, meta),
    ...analyzeDangerousApis(files, meta),
    ...analyzeStructure(files, meta),
    ...analyzeEfficiency(files, meta),
    ...analyzeTesting(files, meta),
    ...analyzeA11y(files, meta),
    ...analyzeReadiness(files, meta),
  ];
}
