const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cleanup = require('../tools/build-cleanup/index.cjs');

test('build cleanup preserves callbacks and treats braces as literal paths', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'coded-cleanup-'));
  try {
    const literal = path.join(root, 'account{one,two}');
    const sibling = path.join(root, 'accountone');
    fs.mkdirSync(literal);
    fs.mkdirSync(sibling);
    fs.writeFileSync(path.join(literal, 'file.txt'), 'fixture');
    await new Promise((resolve, reject) => cleanup(literal, { maxBusyTries: 6 },
      (error) => error ? reject(error) : resolve()));
    assert.equal(fs.existsSync(literal), false);
    assert.equal(fs.existsSync(sibling), true);
    await new Promise((resolve, reject) => cleanup(literal,
      (error) => error ? reject(error) : resolve()));
    cleanup.sync(sibling, { maxBusyTries: 6 });
    cleanup.sync(sibling);
    assert.equal(fs.existsSync(sibling), false);
    assert.throws(() => cleanup(root), /callback/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('legacy temp uses the cleanup adapter for async and sync cleanup', async () => {
  const { createRequire } = require('node:module');
  const fromTemp = createRequire(require.resolve('temp'));
  assert.equal(fromTemp('rimraf'), require('rimraf'));
  const temp = require('temp').track();
  const directory = temp.mkdirSync('coded-temp-test-');
  fs.writeFileSync(path.join(directory, 'test.txt'), 'fixture');
  await new Promise((resolve, reject) => temp.cleanup((error) => error ? reject(error) : resolve()));
  assert.equal(fs.existsSync(directory), false);
  const next = temp.mkdirSync('coded-temp-test-');
  temp.cleanupSync();
  assert.equal(fs.existsSync(next), false);
});

test('patched glob excludes absolute ignored paths inside a brace-named directory', async () => {
  const { glob } = await import('glob');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'coded-glob-'));
  try {
    const source = path.join(root, 'source{one,two}');
    fs.mkdirSync(source);
    fs.writeFileSync(path.join(source, 'keep.txt'), 'public fixture');
    fs.writeFileSync(path.join(source, 'private.txt'), 'excluded fixture');
    const files = await glob('*', {
      cwd: source,
      root: source,
      ignore: ['/private.txt']
    });
    assert.deepEqual(files, ['keep.txt']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('patched archive tool retains its packaging and exclusion APIs', async () => {
  const asar = await import('@electron/asar');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'coded-archive-'));
  try {
    const source = path.join(root, 'source');
    fs.mkdirSync(source);
    fs.writeFileSync(path.join(source, 'keep.txt'), 'public fixture');
    fs.writeFileSync(path.join(source, 'private.txt'), 'excluded fixture');
    const archive = path.join(root, 'fixture.asar');
    await asar.createPackageWithOptions(source, archive, {
      globOptions: { ignore: [path.join(source, 'private.txt').replace(/\\/g, '/')] }
    });
    assert.equal(asar.extractFile(archive, 'keep.txt').toString(), 'public fixture');
    assert.equal(asar.listPackage(archive).some((name) => name.endsWith('private.txt')), false);
    asar.uncacheAll();
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
