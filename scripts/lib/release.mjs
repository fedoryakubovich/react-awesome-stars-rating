import { analyzeCommits } from '@semantic-release/commit-analyzer';
import { generateNotes } from '@semantic-release/release-notes-generator';

const SEMVER_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

export const parseGitLog = (output) =>
  output
    .split('\x1e')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const separator = entry.indexOf('\x1f');
      if (separator === -1) return null;
      return {
        hash: entry.slice(0, separator).trim(),
        message: entry.slice(separator + 1).trim(),
      };
    })
    .filter(Boolean);

export const selectLatestReleaseTag = (tags) => {
  const parsed = tags
    .map((tag) => {
      const match = SEMVER_TAG.exec(tag.trim());
      if (!match) return null;
      return {
        tag: match[0],
        version: `${match[1]}.${match[2]}.${match[3]}`,
        parts: [Number(match[1]), Number(match[2]), Number(match[3])],
      };
    })
    .filter(Boolean)
    .sort((left, right) => {
      for (let i = 0; i < 3; i += 1) {
        if (left.parts[i] !== right.parts[i]) {
          return right.parts[i] - left.parts[i];
        }
      }
      return 0;
    });

  return parsed[0] ?? null;
};

export const bumpVersion = (currentVersion, releaseType) => {
  if (!releaseType) return null;
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(currentVersion);
  if (!match) {
    throw new Error(`Invalid semantic version: ${currentVersion}`);
  }
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);

  switch (releaseType) {
    case 'major':
      return `${major + 1}.0.0`;
    case 'minor':
      return `${major}.${minor + 1}.0`;
    case 'patch':
      return `${major}.${minor}.${patch + 1}`;
    default:
      throw new Error(`Unsupported release type: ${releaseType}`);
  }
};

export const planRelease = async ({
  commits,
  lastTag,
  lastVersion,
  lastHead,
  headSha,
  repositoryUrl,
  cwd = process.cwd(),
}) => {
  if (commits.length === 0) return null;

  const logger = { log: () => {} };
  const releaseType = await analyzeCommits(
    { preset: 'conventionalcommits' },
    { commits, cwd, logger },
  );

  if (!releaseType) return null;

  const nextVersion = bumpVersion(lastVersion, releaseType);
  const nextTag = `v${nextVersion}`;
  const notes = await generateNotes(
    { preset: 'conventionalcommits' },
    {
      commits,
      cwd,
      lastRelease: {
        gitHead: lastHead,
        gitTag: lastTag,
        version: lastVersion,
      },
      nextRelease: {
        gitHead: headSha,
        gitTag: nextTag,
        type: releaseType,
        version: nextVersion,
      },
      options: { repositoryUrl },
      logger,
    },
  );

  return {
    releaseType,
    nextVersion,
    nextTag,
    notes: notes.trim(),
  };
};
