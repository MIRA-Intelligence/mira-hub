import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadSkills } from './loadSkills.mjs';

test('built-ins opt in by metadata and cannot shadow an existing slug', async (t) => {
  const repo = await fs.mkdtemp(path.join(os.tmpdir(), 'mira-registry-'));
  t.after(() => fs.rm(repo, { recursive: true, force: true }));
  const skills = path.join(repo, 'skills');
  const group = path.join(repo, 'builtin_skills', 'research');
  const write = async (root, slug, publish) => {
    const dir = path.join(root, slug);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'SKILL.md'), `---\nname: ${slug}\ndescription: Example\n---\n`);
    if (publish) await fs.writeFile(path.join(dir, 'mirahub.yaml'),
      `slug: ${slug}\nversion: 1.0.0\ntags: [demo]\ndescription: {zh: 示例}\n`);
    return dir;
  };
  await write(skills, 'zeta', true);
  assert.deepEqual((await loadSkills(skills)).map(s => s.slug), ['zeta']);
  await write(group, 'private', false);
  const shared = await write(group, 'alpha', true);
  await fs.writeFile(path.join(shared, 'harness.yaml'), 'name: alpha\n');
  await fs.mkdir(path.join(shared, '__pycache__'));
  await fs.writeFile(path.join(shared, '__pycache__', 'example.pyc'), '');
  const records = await loadSkills(skills);
  assert.deepEqual(records.map(s => s.slug), ['alpha', 'zeta']);
  assert.deepEqual(records[0].files, ['SKILL.md', 'harness.yaml', 'mirahub.yaml']);
  await write(skills, 'alpha', true);
  await assert.rejects(loadSkills(skills), /duplicate skill slug/);
  await fs.rename(path.join(skills, 'alpha'), path.join(skills, '_disabled'));
  await fs.writeFile(path.join(shared, 'mirahub.yaml'), 'slug: wrong');
  await assert.rejects(loadSkills(skills), /schema errors/);
});
