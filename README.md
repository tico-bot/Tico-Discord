# Tico para Discord

Bot de **administraÃ§Ã£o e moderaÃ§Ã£o de servidores Discord**, desenvolvido com Node.js e Discord.js 14. A organizaÃ§Ã£o modular segue a arquitectura do Tico para WhatsApp, mas as acÃ§Ãµes utilizam nativamente cargos, membros, canais, permissÃµes e interacÃ§Ãµes do Discord.

> Este projecto Ã© exclusivamente administrativo. NÃ£o inclui economia, Prata, carteiras, transferÃªncias, jogos, relacionamentos, pets, XP ou sistemas de entretenimento.

## Funcionalidades

### ModeraÃ§Ã£o de membros
- `/ban` e `/unban` â€” banir ou remover um banimento por ID.
- `/kick` â€” expulsar um membro.
- `/timeout` e `/untimeout` â€” aplicar ou remover timeout.
- `/warn`, `/warnings` e `/clearwarns` â€” advertÃªncias persistentes por servidor.
- `/nick` â€” alterar ou remover o apelido de um membro.
- `/role` â€” atribuir ou remover cargos; por seguranÃ§a, nÃ£o atribui cargos com permissÃ£o de Administrador.
- `/reportar` â€” enviar uma denÃºncia privada Ã  equipa de moderaÃ§Ã£o. Exige um canal de registos vÃ¡lido e com permissÃµes de envio; aplica um intervalo de 30 segundos por denunciante para reduzir spam.

### GestÃ£o de canais e mensagens
- `/purge` â€” apagar entre 2 e 100 mensagens recentes.
- `/purgeuser` â€” apagar mensagens recentes de um membro especÃ­fico.
- `/lock` e `/unlock` â€” bloquear/desbloquear canais, preservando a permissÃ£o anterior de @everyone.
- `/slowmode` â€” configurar o intervalo entre mensagens.

### SeguranÃ§a e configuraÃ§Ã£o
- `/antilink` â€” remover links automaticamente, incluindo domÃ­nios escritos sem `https://` ou `www`. E-mails e nomes de ficheiros comuns nÃ£o sÃ£o tratados como links.
- `/linkallow adicionar`, `/linkallow remover` e `/linkallow listar` â€” gerir domÃ­nios permitidos pelo anti-link. Os subdomÃ­nios de um domÃ­nio autorizado tambÃ©m sÃ£o aceites.
- `/antiflood` â€” detectar excesso de mensagens por membro e servidor. O limite configurado Ã© permitido; a acÃ§Ã£o acontece apenas na mensagem seguinte que ultrapassar esse limite. O Tico tenta aplicar timeout de 5 minutos; se nÃ£o conseguir, mantÃ©m uma contenÃ§Ã£o local de 1 minuto.
- `/setlogchannel` â€” definir o canal que recebe registos.
- `/modlogs` â€” consultar os registos recentes.
- `/boasvindas` â€” configurar mensagens de boas-vindas.
- `/config` â€” consultar as configuraÃ§Ãµes administrativas.
- `/ajuda` â€” resumo das funcionalidades.
- `/comandos` â€” catÃ¡logo dinÃ¢mico dos comandos carregados.

TambÃ©m existem `/ping`, `/server` e `/user`, preservados do projecto inicial.

## CatÃ¡logo de comandos

O catÃ¡logo para consulta e manutenÃ§Ã£o estÃ¡ em [docs/COMANDOS.md](docs/COMANDOS.md). Ã‰ gerado directamente a partir dos ficheiros existentes em `src/commands/`.

Sempre que alterares ou acrescentares comandos, actualiza o catÃ¡logo com:

```bash
npm run docs:commands
```

O comando `/comandos` tambÃ©m apresenta a lista actual carregada pelo bot.

## Estrutura

```text
Tico-Discord/
â”œâ”€â”€ index.js
â”œâ”€â”€ deploy-commands.js
â”œâ”€â”€ package.json
â”œâ”€â”€ .env
â”œâ”€â”€ docs/
â”‚   â””â”€â”€ COMANDOS.md
â””â”€â”€ src/
    â”œâ”€â”€ commands/
    â”‚   â”œâ”€â”€ general/
    â”‚   â””â”€â”€ moderation/
    â”œâ”€â”€ events/
    â”œâ”€â”€ scripts/
    â”œâ”€â”€ services/
    â”‚   â””â”€â”€ store.js
    â””â”€â”€ utils/
```

## InstalaÃ§Ã£o e execuÃ§Ã£o

Requisitos: **Node.js 20.19.0 ou superior**.

1. Instala as dependÃªncias:
   ```bash
   npm install
   ```
2. Cria uma cÃ³pia de `.env.example` chamada `.env` e preenche:
   ```dotenv
   TOKEN=token_do_bot
   CLIENT_ID=id_da_aplicacao
   GUILD_ID=id_do_servidor_para_testes
   MONGODB_URI=mongodb+srv://utilizador:senha@cluster-host/tico_discord?retryWrites=true&w=majority&appName=TicoDiscord
   ```
   `GUILD_ID` Ã© opcional. Quando definido, os comandos sÃ£o registados apenas nesse servidor, o que Ã© Ãºtil durante o desenvolvimento. `MONGODB_URI` Ã© obrigatÃ³rio para iniciar o bot.
3. Regista os comandos:
   ```bash
   npm run deploy
   ```
4. Inicia o bot:
   ```bash
   npm start
   ```

Durante o desenvolvimento, usa `npm run dev`.

## MongoDB Atlas

O Tico utiliza o driver oficial `mongodb` e liga ao Atlas antes de iniciar a sessÃ£o do Discord. Se a base de dados estiver indisponÃ­vel, o bot nÃ£o inicia parcialmente nem aceita comandos sem persistÃªncia.

No MongoDB Atlas:
- Cria ou confirma um utilizador de base de dados com permissÃµes de leitura e escrita na base `tico_discord`.
- Adiciona o endereÃ§o IP da mÃ¡quina que executa o bot Ã  Network Access / IP Access List do projecto Atlas.
- Usa a connection string SRV fornecida por Atlas e substitui o marcador da palavra-passe.
- Se a palavra-passe contiver caracteres reservados numa URI, codifica-os em percent-encoding antes de guardar a string em `.env`.

O Tico cria automaticamente as colecÃ§Ãµes:
- `guild_settings` â€” configuraÃ§Ãµes isoladas por servidor.
- `warnings` â€” advertÃªncias separadas por servidor e membro.
- `mod_logs` â€” registos de moderaÃ§Ã£o por servidor, mantendo os 200 mais recentes.
- `migrations` â€” controlo de migraÃ§Ãµes executadas.

As ligaÃ§Ãµes sÃ£o reutilizadas por um Ãºnico MongoClient, com pool de ligaÃ§Ãµes e encerramento controlado quando o processo termina.

### MigraÃ§Ã£o do armazenamento antigo

Se existir `data/state.json`, o Tico importa configuraÃ§Ãµes, advertÃªncias e registos para o MongoDB uma Ãºnica vez, atravÃ©s de um marcador de migraÃ§Ã£o. O ficheiro antigo nÃ£o Ã© apagado nem alterado automaticamente. Depois de confirmares os dados no Atlas, podes arquivÃ¡-lo manualmente.

## Intents e permissÃµes no Discord Developer Portal

Activa os intents privilegiados **Server Members Intent** e **Message Content Intent**. O bot precisa, conforme as funÃ§Ãµes utilizadas, de permissÃµes como:
- View Channels, Send Messages, Read Message History e Embed Links;
- Manage Messages, Manage Channels e Manage Roles;
- Kick Members, Ban Members, Moderate Members e Manage Nicknames.

Concede apenas as permissÃµes necessÃ¡rias. Para editar permissÃµes de canal, o bot precisa de `Manage Roles`; para apagar mensagens, precisa de `Manage Messages`. O cargo do Tico deve ficar acima dos cargos que precisa gerir ou moderar. Os comandos validam as permissÃµes de quem os executa e a hierarquia de cargos.

## Testes

Executa:

```bash
npm test
npm run docs:commands
```

Os testes verificam os comandos, eventos, detecÃ§Ã£o de links, limite exacto do Anti-Flood, isolamento de configuraÃ§Ãµes e advertÃªncias, limites de retenÃ§Ã£o, persistÃªncia atravÃ©s do adaptador de armazenamento e protecÃ§Ãµes de moderaÃ§Ã£o. Os testes unitÃ¡rios usam colecÃ§Ãµes simuladas e nÃ£o precisam de credenciais Atlas.

## SeguranÃ§a

- Nunca partilhes o token do bot, a palavra-passe do Atlas ou o ficheiro `.env`.
- O ficheiro `.env` e os dados privados estÃ£o no `.gitignore`.
- O Tico nÃ£o consegue moderar membros com cargos iguais ou superiores ao moderador.
- O proprietÃ¡rio do servidor e o prÃ³prio bot sÃ£o protegidos contra acÃ§Ãµes de moderaÃ§Ã£o.
- A protecÃ§Ã£o anti-link ignora membros com Manage Messages ou Administrator.
- Os registos nÃ£o fazem ping aos membros mencionados.
- A ligaÃ§Ã£o ao MongoDB Ã© validada antes do login no Discord; falhas de ligaÃ§Ã£o nÃ£o deixam o bot arrancar em estado inconsistente.

