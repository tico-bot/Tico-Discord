'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { PermissionFlagsBits } = require('discord.js');

const ROOT = path.resolve(__dirname, '../..');
const COMMANDS_DIR = path.join(ROOT, 'src', 'commands');
const OUTPUT = path.join(ROOT, 'docs', 'COMANDOS.md');
const CATEGORY_LABELS = {
  general: 'Informações e ajuda',
  moderation: 'Administração e moderação',
};

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walk(fullPath);
    return entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [fullPath] : [];
  });
}

function describeOption(option) {
  const required = option.required ? ' (obrigatório)' : '';
  const choices = Array.isArray(option.choices) && option.choices.length
    ? ' — opções: ' + option.choices.map(choice => choice.name).join(', ')
    : '';
  return '  - ' + option.name + ' — ' + (option.description || 'Sem descrição') + required + choices;
}

function main() {
  const groups = new Map();
  for (const file of walk(COMMANDS_DIR)) {
    const command = require(file);
    const json = command && command.data && typeof command.data.toJSON === 'function'
      ? command.data.toJSON()
      : null;
    if (!json || !json.name) continue;
    const category = path.basename(path.dirname(file));
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push({ json, file: path.relative(ROOT, file) });
  }

  const lines = [
    '# Catálogo de comandos — Tico Discord',
    '',
    '> Gerado automaticamente por npm run docs:commands. Não edites as secções geradas manualmente; altera o próprio comando e volta a gerar este ficheiro.',
    '',
    'Este catálogo contém os comandos existentes no código. O registo na API do Discord é feito separadamente com npm run deploy.',
    '',
  ];

  for (const [category, commands] of groups) {
    lines.push('## ' + (CATEGORY_LABELS[category] || category), '');
    commands.sort((a, b) => a.json.name.localeCompare(b.json.name));
    for (const item of commands) {
      const json = item.json;
      lines.push('### /' + json.name, '', json.description || 'Sem descrição.', '', '- Ficheiro: ' + item.file);
      if (json.default_member_permissions && json.default_member_permissions !== '0') {
        const mask = BigInt(json.default_member_permissions);
        const required = Object.entries(PermissionFlagsBits)
          .filter(([, bit]) => (mask & BigInt(bit)) === BigInt(bit))
          .map(([name]) => name);
        lines.push('- Permissões padrão: ' + (required.join(', ') || 'Definidas pelo Discord'));
      } else {
        lines.push('- Permissões padrão: sem restrição específica no registo do comando');
      }
      if (Array.isArray(json.options) && json.options.length) {
        lines.push('- Opções:');
        for (const option of json.options) {
          if (option.type === 1 || option.type === 2) {
            lines.push('  - ' + option.name + ' — ' + (option.description || ''));
            for (const nested of option.options || []) lines.push(describeOption(nested));
          } else {
            lines.push(describeOption(option));
          }
        }
      }
      lines.push('');
    }
  }

  lines.push(
    '## Notas de manutenção', '',
    '- Acrescenta ou altera comandos em src/commands/.',
    '- Mantém verificações de permissões e hierarquia em comandos administrativos.',
    '- Depois de alterar comandos, executa npm test e npm run docs:commands.',
    '- Para publicar as alterações na aplicação Discord, executa npm run deploy.',
    ''
  );
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  fs.writeFileSync(OUTPUT, lines.join('\n'), 'utf8');
  console.log('Catálogo actualizado: ' + path.relative(ROOT, OUTPUT) + ' (' +
    [...groups.values()].reduce((sum, list) => sum + list.length, 0) + ' comandos)');
}

main();
