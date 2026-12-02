'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(fullPath) : (entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [fullPath] : []);
  });
}

test('todos os comandos têm definição válida e nomes únicos', () => {
  const files = walk(__dirname);
  const commands = files.map(file => ({ file, command: require(file) }));
  const names = commands.map(({ command }) => command.data?.toJSON?.().name);
  assert.ok(commands.length >= 25, 'esperava pelo menos 25 comandos administrativos');
  assert.ok(names.every(name => typeof name === 'string' && /^[a-z0-9-]{1,32}$/.test(name)));
  assert.equal(new Set(names).size, names.length, 'não pode haver nomes de comandos duplicados');
  assert.ok(['comandos', 'linkallow', 'nick', 'purgeuser'].every(name => names.includes(name)));
  assert.ok(commands.every(({ file }) => ['general', 'moderation'].includes(path.basename(path.dirname(file)))),
    'o projecto Discord deve conter apenas comandos gerais e administrativos');

  for (const { file, command } of commands) {
    assert.equal(typeof command.execute, 'function', `${file} precisa exportar execute()`);
    const json = command.data.toJSON();
    assert.ok(json.description.length > 0 && json.description.length <= 100);
  }
});

test('eventos registados exportam nome e executor', () => {
  const directory = path.resolve(__dirname, '../events');
  for (const file of walk(directory)) {
    const event = require(file);
    assert.equal(typeof event.name, 'string', `${file} precisa de nome`);
    assert.equal(typeof event.execute, 'function', `${file} precisa de execute()`);
  }
});
