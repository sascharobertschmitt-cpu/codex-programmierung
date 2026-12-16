#!/usr/bin/env node
// Explicit, pinned, detached source retrieval. Does not install or run third-party code.
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lock = JSON.parse(readFileSync(resolve(root, 'aal-you-ready/SOURCES.lock.json'), 'utf8'));
const dest = resolve(root, 'aal-you-ready/.references');
const ids = new Set();
if (lock.schemaVersion !== 1 || !Array.isArray(lock.sources)) throw Error('Unsupported source lock');
for (const s of lock.sources) {
  if (!/^[a-z0-9-]+$/.test(s.id) || ids.has(s.id) ||
      !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(s.repo) ||
      !/^[a-f0-9]{40}$/.test(s.sha)) throw Error('Invalid or duplicate locked source: ' + s.id);
  ids.add(s.id);
}
const args = process.argv.slice(2);
if (args.length === 0 || (args.length === 1 && args[0] === '--list')) {
  for (const s of lock.sources) console.log([s.id, s.mode, s.license ?? 'own-source', s.repo, s.sha].join('\t'));
} else if (args.length === 2 && args[0] === '--fetch') {
  const s = lock.sources.find(x => x.id === args[1]);
  if (!s) throw Error('Unknown source ID. Use --list.');
  const path = resolve(dest, s.id);
  function git(params, cwd, quiet = false) {
    const r = spawnSync('git', params, { cwd, encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit' });
    if (r.error || r.status !== 0) throw Error('Git operation failed: ' + params[0] + (r.stderr || ''));
    return r.stdout?.trim();
  }
  mkdirSync(dest, {recursive:true});
  if (existsSync(path)) {
    if (!existsSync(resolve(path,'.git')) || git(['rev-parse','HEAD'],path,true) !== s.sha) throw Error('Existing checkout differs from lock; inspect manually: ' + path);
    if (git(['status','--porcelain'],path,true)) throw Error('Reference has local changes; inspect manually.');
  } else {
    mkdirSync(path);
    git(['init'],path);
    git(['remote','add','origin','https://github.com/'+s.repo+'.git'],path);
    git(['-c','protocol.file.allow=never','fetch','--depth=1','origin',s.sha],path);
    git(['-c','core.hooksPath=/dev/null','checkout','--detach','FETCH_HEAD'],path);
    if (git(['rev-parse','HEAD'],path,true) !== s.sha) throw Error('Fetched SHA mismatch');
  }
  console.log('Verified reference:', path, s.sha, '(not installed; verify licenses first)');
} else {
  console.error('Usage: node tools/ayr-reference.mjs --list | --fetch <id>');
  process.exitCode = 2;
}
