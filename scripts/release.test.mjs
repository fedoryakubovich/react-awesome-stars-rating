import { describe, expect, test } from 'vitest';

import {
  bumpVersion,
  parseGitLog,
  planRelease,
  selectLatestReleaseTag,
} from './lib/release.mjs';

const repositoryUrl =
  'https://github.com/fedoryakubovich/react-awesome-stars-rating.git';

describe('release planning helpers', () => {
  test('parses multi-line commit bodies from git log output', () => {
    const raw =
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\x1ffix: first\n\nBody line\x1e' +
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\x1ffeat!: breaking change\x1e';
    expect(parseGitLog(raw)).toEqual([
      {
        hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        message: 'fix: first\n\nBody line',
      },
      {
        hash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        message: 'feat!: breaking change',
      },
    ]);
    expect(parseGitLog('')).toEqual([]);
  });

  test('selects the highest stable semver tag', () => {
    expect(
      selectLatestReleaseTag([
        'v1.4.2',
        'v1.10.0',
        'v1.4.3',
        'v2.0.0-beta.1',
        'not-a-tag',
      ]),
    ).toEqual({
      tag: 'v1.10.0',
      version: '1.10.0',
      parts: [1, 10, 0],
    });
    expect(selectLatestReleaseTag(['beta', 'v1.0.0-rc.1'])).toBeNull();
  });

  test('bumps major, minor and patch versions', () => {
    expect(bumpVersion('1.4.3', 'patch')).toBe('1.4.4');
    expect(bumpVersion('1.4.3', 'minor')).toBe('1.5.0');
    expect(bumpVersion('1.4.3', 'major')).toBe('2.0.0');
    expect(bumpVersion('1.4.3', null)).toBeNull();
    expect(() => bumpVersion('invalid', 'patch')).toThrow();
  });

  test('plans patch, minor, major and no-op releases using conventionalcommits', async () => {
    const base = {
      lastTag: 'v1.4.3',
      lastVersion: '1.4.3',
      lastHead: '1'.repeat(40),
      headSha: '2'.repeat(40),
      repositoryUrl,
    };

    const choreOnly = await planRelease({
      ...base,
      commits: [{ hash: 'a'.repeat(40), message: 'chore: update deps' }],
    });
    expect(choreOnly).toBeNull();

    const patch = await planRelease({
      ...base,
      commits: [{ hash: 'a'.repeat(40), message: 'fix: clear hover state' }],
    });
    expect(patch?.releaseType).toBe('patch');
    expect(patch?.nextVersion).toBe('1.4.4');
    expect(patch?.nextTag).toBe('v1.4.4');
    expect(patch?.notes).toContain('Bug Fixes');
    expect(patch?.notes).toContain('clear hover state');

    const minor = await planRelease({
      ...base,
      commits: [{ hash: 'b'.repeat(40), message: 'feat: add rtl support' }],
    });
    expect(minor?.releaseType).toBe('minor');
    expect(minor?.nextVersion).toBe('1.5.0');

    const major = await planRelease({
      ...base,
      commits: [{ hash: 'c'.repeat(40), message: 'feat!: drop legacy prop' }],
    });
    expect(major?.releaseType).toBe('major');
    expect(major?.nextVersion).toBe('2.0.0');
  });
});
