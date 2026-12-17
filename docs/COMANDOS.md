# Catálogo de comandos — Tico Discord

> Gerado automaticamente por npm run docs:commands. Não edites as secções geradas manualmente; altera o próprio comando e volta a gerar este ficheiro.

Este catálogo contém os comandos existentes no código. O registo na API do Discord é feito separadamente com npm run deploy.

## Informações e ajuda

### /ajuda

Mostra um resumo dos recursos administrativos do Tico.

- Ficheiro: src\commands\general\ajuda.js
- Permissões padrão: sem restrição específica no registo do comando

### /comandos

Lista todos os comandos actualmente carregados pelo Tico.

- Ficheiro: src\commands\general\comandos.js
- Permissões padrão: sem restrição específica no registo do comando

### /ping

Verifica a latência do Tico.

- Ficheiro: src\commands\general\ping.js
- Permissões padrão: sem restrição específica no registo do comando

### /server

Exibe informações deste servidor.

- Ficheiro: src\commands\general\server.js
- Permissões padrão: sem restrição específica no registo do comando

### /user

Exibe informações de um membro.

- Ficheiro: src\commands\general\user.js
- Permissões padrão: sem restrição específica no registo do comando
- Opções:
  - membro — Membro consultado.

## Administração e moderação

### /aceitar

Aceita um pedido para entrar neste servidor.

- Ficheiro: src\commands\moderation\aceitar.js
- Permissões padrão: KickMembers
- Opções:
  - id — ID do pedido de entrada no Discord. (obrigatório)

### /aceitartodos

Aceita todos os pedidos de entrada pendentes.

- Ficheiro: src\commands\moderation\aceitartodos.js
- Permissões padrão: KickMembers

### /antiflood

Configura a protecção contra excesso de mensagens.

- Ficheiro: src\commands\moderation\antiflood.js
- Permissões padrão: ManageGuild
- Opções:
  - activado — Activar a protecção. (obrigatório)
  - limite — Mensagens permitidas na janela (2–20).
  - janela — Janela em segundos (2–60).

### /antilink

Activa ou desactiva a remoção automática de links.

- Ficheiro: src\commands\moderation\antilink.js
- Permissões padrão: ManageGuild
- Opções:
  - activado — Activar a protecção contra links. (obrigatório)

### /ban

Bane um membro do servidor.

- Ficheiro: src\commands\moderation\ban.js
- Permissões padrão: BanMembers
- Opções:
  - membro — Membro a banir. (obrigatório)
  - motivo — Motivo do banimento.

### /boasvindas

Configura as mensagens de boas-vindas.

- Ficheiro: src\commands\moderation\boasvindas.js
- Permissões padrão: ManageGuild
- Opções:
  - activado — Activar ou desactivar boas-vindas. (obrigatório)
  - canal — Canal que receberá a mensagem.
  - mensagem — Use {user}, {server} e {memberCount}.

### /clearwarns

Remove todas as advertências de um membro.

- Ficheiro: src\commands\moderation\clearwarns.js
- Permissões padrão: ModerateMembers
- Opções:
  - membro — Membro em questão. (obrigatório)

### /config

Mostra as configurações administrativas do Tico neste servidor.

- Ficheiro: src\commands\moderation\config.js
- Permissões padrão: ManageGuild

### /kick

Expulsa um membro do servidor.

- Ficheiro: src\commands\moderation\kick.js
- Permissões padrão: KickMembers
- Opções:
  - membro — Membro a expulsar. (obrigatório)
  - motivo — Motivo da expulsão.

### /linkallow

Gere a lista de domínios permitidos pelo anti-link.

- Ficheiro: src\commands\moderation\linkallow.js
- Permissões padrão: ManageGuild
- Opções:
  - adicionar — Permite um domínio.
  - dominio — Ex.: example.com (obrigatório)
  - remover — Remove um domínio permitido.
  - dominio — Domínio a remover. (obrigatório)
  - listar — Mostra a lista de domínios permitidos.

### /lock

Bloqueia o envio de mensagens no canal.

- Ficheiro: src\commands\moderation\lock.js
- Permissões padrão: ManageChannels
- Opções:
  - canal — Canal a bloquear.

### /modlogs

Consulta os registos recentes de moderação deste servidor.

- Ficheiro: src\commands\moderation\modlogs.js
- Permissões padrão: ManageMessages
- Opções:
  - quantidade — Registos a consultar (1–15).

### /nick

Altera ou remove o apelido de um membro.

- Ficheiro: src\commands\moderation\nick.js
- Permissões padrão: ManageNicknames
- Opções:
  - membro — Membro afectado. (obrigatório)
  - apelido — Deixa vazio para remover o apelido.

### /pedidos

Lista os pedidos pendentes para entrar neste servidor.

- Ficheiro: src\commands\moderation\pedidos.js
- Permissões padrão: KickMembers
- Opções:
  - depois — ID do último pedido da página anterior (opcional).

### /purge

Apaga entre 2 e 100 mensagens recentes.

- Ficheiro: src\commands\moderation\purge.js
- Permissões padrão: ManageMessages
- Opções:
  - quantidade — Número de mensagens. (obrigatório)

### /purgeuser

Apaga mensagens recentes de um membro neste canal.

- Ficheiro: src\commands\moderation\purgeuser.js
- Permissões padrão: ManageMessages
- Opções:
  - membro — Autor das mensagens. (obrigatório)
  - quantidade — Mensagens a analisar (1–100). (obrigatório)
  - canal — Canal a analisar.

### /recusar

Recusa um pedido para entrar neste servidor.

- Ficheiro: src\commands\moderation\recusar.js
- Permissões padrão: KickMembers
- Opções:
  - id — ID do pedido de entrada no Discord. (obrigatório)
  - motivo — Motivo da recusa (máximo de 160 caracteres).

### /recusartodos

Recusa todos os pedidos de entrada pendentes.

- Ficheiro: src\commands\moderation\recusartodos.js
- Permissões padrão: KickMembers

### /reportar

Envia uma denúncia privada à equipa de moderação.

- Ficheiro: src\commands\moderation\reportar.js
- Permissões padrão: sem restrição específica no registo do comando
- Opções:
  - membro — Membro denunciado. (obrigatório)
  - motivo — Explique o que aconteceu. (obrigatório)

### /role

Adiciona ou remove um cargo de um membro.

- Ficheiro: src\commands\moderation\role.js
- Permissões padrão: ManageRoles
- Opções:
  - accao — O que fazer com o cargo. (obrigatório) — opções: Adicionar, Remover
  - membro — Membro afectado. (obrigatório)
  - cargo — Cargo a atribuir ou retirar. (obrigatório)

### /setlogchannel

Define o canal que recebe registos de moderação.

- Ficheiro: src\commands\moderation\setlogchannel.js
- Permissões padrão: ManageGuild
- Opções:
  - canal — Canal de texto para os registos. (obrigatório)

### /slowmode

Define o intervalo entre mensagens de um canal.

- Ficheiro: src\commands\moderation\slowmode.js
- Permissões padrão: ManageChannels
- Opções:
  - segundos — 0 desactiva; máximo de 21600 segundos. (obrigatório)
  - canal — Canal a configurar.

### /timeout

Aplica timeout a um membro.

- Ficheiro: src\commands\moderation\timeout.js
- Permissões padrão: ModerateMembers
- Opções:
  - membro — Membro a silenciar. (obrigatório)
  - minutos — Duração entre 1 e 40320 minutos. (obrigatório)
  - motivo — Motivo do timeout.

### /unban

Remove o banimento de um utilizador através do ID.

- Ficheiro: src\commands\moderation\unban.js
- Permissões padrão: BanMembers
- Opções:
  - id — ID numérico da conta Discord. (obrigatório)
  - motivo — Motivo da remoção do banimento.

### /unlock

Desbloqueia um canal bloqueado pelo Tico.

- Ficheiro: src\commands\moderation\unlock.js
- Permissões padrão: ManageChannels
- Opções:
  - canal — Canal a desbloquear.

### /untimeout

Remove o timeout de um membro.

- Ficheiro: src\commands\moderation\untimeout.js
- Permissões padrão: ModerateMembers
- Opções:
  - membro — Membro a libertar. (obrigatório)
  - motivo — Motivo da remoção.

### /warn

Regista uma advertência para um membro.

- Ficheiro: src\commands\moderation\warn.js
- Permissões padrão: ModerateMembers
- Opções:
  - membro — Membro advertido. (obrigatório)
  - motivo — Motivo da advertência. (obrigatório)

### /warnings

Consulta as advertências de um membro.

- Ficheiro: src\commands\moderation\warnings.js
- Permissões padrão: ModerateMembers
- Opções:
  - membro — Membro consultado. (obrigatório)

## Notas de manutenção

- Acrescenta ou altera comandos em src/commands/.
- Mantém verificações de permissões e hierarquia em comandos administrativos.
- Depois de alterar comandos, executa npm test e npm run docs:commands.
- Para publicar as alterações na aplicação Discord, executa npm run deploy.