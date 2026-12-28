import { spawnSync } from 'node:child_process';
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  parseGitLog,
  planRelease,
  selectLatestReleaseTag,
} from './lib/release.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packageJsonPath = join(projectRoot, 'package.json');
const dryRun = process.argv.includes('--dry-run');

const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options,
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} failed:\n${result.stdout ?? ''}\n${result.stderr ?? ''}`,
    );
  }
  return result.stdout ?? '';
};

const manifestRaw = await readFile(packageJsonPath, 'utf8');
const manifest = JSON.parse(manifestRaw);
const repositoryUrl = manifest.repository?.url ?? manifest.repository;
if (typeof repositoryUrl !== 'string' || !repositoryUrl) {
  throw new Error('package.json must declare a repository URL.');
}

const tagsOutput = run('git', ['tag', '--merged', 'HEAD', '--list', 'v*']);
const latest = selectLatestReleaseTag(tagsOutput.split('\n'));
if (!latest) {
  throw new Error('No existing vX.Y.Z release tag found in git history.');
}

const headSha = run('git', ['rev-parse', 'HEAD']).trim();
const lastHead = run('git', ['rev-list', '-n', '1', latest.tag]).trim();
if (lastHead === headSha) {
  console.log(`HEAD (${headSha}) is already tagged ${latest.tag}. Skipping.`);
  process.exit(0);
}

const rawLog = run('git', [
  'log',
  '--format=%H%x1f%B%x1e',
  `${latest.tag}..HEAD`,
]);
const commits = parseGitLog(rawLog);
const plan = await planRelease({
  commits,
  lastTag: latest.tag,
  lastVersion: latest.version,
  lastHead,
  headSha,
  repositoryUrl,
  cwd: projectRoot,
});

if (!plan) {
  console.log(
    `No releasable commits since ${latest.tag} (${commits.length} analyzed).`,
  );
  process.exit(0);
}

console.log(
  `Planned ${plan.releaseType} release: ${latest.version} -> ${plan.nextVersion} (${plan.nextTag})`,
);

if (dryRun) {
  console.log('\n--- Release notes ---\n');
  console.log(plan.notes);
  process.exit(0);
}

const existingCheck = await fetch(
  `https://registry.npmjs.org/${encodeURIComponent(manifest.name)}/${plan.nextVersion}`,
  { signal: AbortSignal.timeout(30_000) },
);
if (existingCheck.ok) {
  throw new Error(
    `${manifest.name}@${plan.nextVersion} is already published on npm.`,
  );
}
if (existingCheck.status !== 404) {
  throw new Error(
    `npm registry check returned unexpected status ${existingCheck.status}.`,
  );
}

const nextManifest = `${JSON.stringify({ ...manifest, version: plan.nextVersion }, null, 2)}\n`;
try {
  await writeFile(packageJsonPath, nextManifest, 'utf8');
  run('npm', ['publish', '--provenance', '--access', 'public'], {
    stdio: 'inherit',
  });
} finally {
  await writeFile(packageJsonPath, manifestRaw, 'utf8');
}

const notesDirectory = await mkdtemp(join(tmpdir(), 'stars-rating-release-'));
try {
  const notesPath = join(notesDirectory, 'notes.md');
  await writeFile(notesPath, `${plan.notes}\n`, 'utf8');
  run(
    'gh',
    [
      'release',
      'create',
      plan.nextTag,
      '--target',
      headSha,
      '--title',
      plan.nextTag,
      '--notes-file',
      notesPath,
    ],
    { stdio: 'inherit' },
  );
} finally {
  await rm(notesDirectory, { recursive: true, force: true });
}

if (process.env.GITHUB_OUTPUT) {
  await appendFile(
    process.env.GITHUB_OUTPUT,
    `version=${plan.nextVersion}\n`,
    'utf8',
  );
}

console.log(`Released ${manifest.name}@${plan.nextVersion} (${plan.nextTag}).`);
