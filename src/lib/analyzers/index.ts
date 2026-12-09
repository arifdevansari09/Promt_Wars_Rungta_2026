import type { Finding, RepoFile, RepoMeta } from '../schemas';
import { analyzeA11y, hasUiFiles } from './a11y';
import { analyzeDangerousApis } from './dangerousApis';
import { analyzeEfficiency } from './efficiency';
import { analyzeReadiness, buildReadinessChecklist } from './readiness';
import { analyzeSecrets } from './secrets';
import { analyzeStructure } from './structure';
import { analyzeTesting } from './testing';

export { buildReadinessChecklist, hasUiFiles };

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
