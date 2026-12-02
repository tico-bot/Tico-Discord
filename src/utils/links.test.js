'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normaliseDomain, extractLinks, isDomainAllowed, findBlockedLinks } = require('./links');

test('normaliza domínios e rejeita entradas inválidas', () => {
  assert.equal(normaliseDomain('HTTPS://WWW.Example.com/path?q=1'), 'example.com');
  assert.equal(normaliseDomain('sub.example.com'), 'sub.example.com');
  assert.equal(normaliseDomain('javascript:alert(1)'), null);
  assert.equal(normaliseDomain('not a domain'), null);
});

test('extrai links explícitos e ignora pontuação final', () => {
  const links = extractLinks('Visita https://example.com/test. e discord.gg/abc!');
  assert.deepEqual(links.map(link => link.domain), ['example.com', 'discord.gg']);
});

test('detecta domínios sem protocolo, sem confundir e-mails e nomes de ficheiros', () => {
  const links = extractLinks('Entra em evil.com, docs.example.org, arquivo.zip ou video.mov. Email: pessoa@example.com. Ficheiro: regras.pdf.');
  assert.deepEqual(links.map(link => link.domain), ['evil.com', 'docs.example.org', 'arquivo.zip', 'video.mov']);
});

test('allowlist autoriza subdomínios sem autorizar domínios parecidos', () => {
  assert.equal(isDomainAllowed('docs.example.com', ['example.com']), true);
  assert.equal(isDomainAllowed('example.com.evil.test', ['example.com']), false);
  assert.deepEqual(
    findBlockedLinks('https://ok.example.com e https://evil.test e outro-malicioso.net', ['example.com'])
      .map(x => x.domain),
    ['evil.test', 'outro-malicioso.net'],
  );
});
