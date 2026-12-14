const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

function readSources(registryPath) {
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8').replace(/^\uFEFF/, ''));
  if (!Array.isArray(registry.skills)) {
    throw new Error('The source registry must contain a skills array.');
  }

  const sources = new Map();
  for (const entry of registry.skills) {
    if (!entry || typeof entry.name !== 'string' || !entry.name || sources.has(entry.name)) {
      throw new Error('The source registry contains a missing or duplicate skill name.');
    }
    sources.set(entry.name, entry);
  }
  return sources;
}

function githubSource(entry, name) {
  if (!entry?.repository_url) return null;

  // Accept repository URLs only. In particular, never copy user info, queries or fragments.
  const match = /^https?:\/\/github\.com\/([a-z\d-]+)\/([a-z\d_.-]+)\/?$/i.exec(entry.repository_url);
  const repository = match?.[2].replace(/\.git$/i, '');
  if (!repository || repository === '.' || repository === '..') {
    throw new Error(`${name}: expected a GitHub owner/repository URL without credentials, query or fragment.`);
  }

  const source = { repository_url: `https://github.com/${match[1]}/${repository}` };
  for (const [field, registryField] of [
    ['repository_subpath', 'repository_subpath'],
    ['branch_or_tag', 'branch_or_tag'],
    ['revision', 'current_revision'],
  ]) {
    const value = entry[registryField] ?? null;
    if (value !== null && typeof value !== 'string') {
      throw new Error(`${name}: expected a string or null for ${registryField}.`);
    }
    source[field] = value;
  }
  return source;
}

function readSkill(frontmatterParser, skillsRoot, name, entry) {
  const content = fs.readFileSync(path.join(skillsRoot, name, 'SKILL.md'));
  const lines = content.toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  const end = lines.findIndex((line, index) => index > 0 && line.trimEnd() === '---');
  if (lines[0].trimEnd() !== '---' || end < 0) {
    throw new Error(`${name}: missing YAML frontmatter in SKILL.md.`);
  }

  const document = frontmatterParser.parseDocument(lines.slice(1, end).join('\n'));
  if (document.errors.length) {
    throw new Error(`${name}: invalid YAML frontmatter (${document.errors[0].code}).`);
  }
  const data = document.toJS();
  if (data?.name !== name || typeof data.description !== 'string' || !data.description.trim()) {
    throw new Error(`${name}: SKILL.md must declare its folder name and a nonempty description.`);
  }
  return {
    name,
    source: githubSource(entry, name),
    description: data.description,
    skill_md_sha256: createHash('sha256').update(content).digest('hex'),
  };
}

function main() {
  const { values } = parseArgs({ options: {
    'skills-root': { type: 'string' },
    'source-registry': { type: 'string' },
    output: { type: 'string' },
    'yaml-module': { type: 'string' },
  } });
  const { 'skills-root': skillsRoot, 'source-registry': registryPath, output } = values;
  if (!skillsRoot || !registryPath || !output) {
    throw new Error('Usage: node export-skill-routes.cjs --skills-root DIR --source-registry FILE --output FILE [--yaml-module DIR]');
  }

  const yamlModule = values['yaml-module'];
  const yaml = require(yamlModule ? path.resolve(yamlModule) : 'yaml');
  const sources = readSources(registryPath);
  const names = fs.readdirSync(skillsRoot, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => entry.name)
    .sort();
  if (!names.length) throw new Error('The selected skill root has no skill directories.');

  const skills = names.map(name => readSkill(yaml, skillsRoot, name, sources.get(name)));
  const manifest = { schema_version: 1, skills };
  fs.writeFileSync(output, `${JSON.stringify(manifest, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  const unknown = skills.filter(skill => skill.source === null).map(skill => skill.name);
  console.log(`Wrote ${skills.length} skills. Unknown GitHub sources: ${unknown.join(', ') || 'none'}.`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
