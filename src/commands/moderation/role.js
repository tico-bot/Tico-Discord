'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { canModerate, fetchTargetMember, logModeration, replyEphemeral } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('role')
    .setDescription('Adiciona ou remove um cargo de um membro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addStringOption(o => o.setName('accao').setDescription('O que fazer com o cargo.').setRequired(true)
      .addChoices({ name: 'Adicionar', value: 'add' }, { name: 'Remover', value: 'remove' }))
    .addUserOption(o => o.setName('membro').setDescription('Membro afectado.').setRequired(true))
    .addRoleOption(o => o.setName('cargo').setDescription('Cargo a atribuir ou retirar.').setRequired(true)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageRoles)) return replyEphemeral(interaction, 'Não tens permissão para gerir cargos.');
    const action = interaction.options.getString('accao');
    const user = interaction.options.getUser('membro');
    const role = interaction.options.getRole('cargo');
    const target = await fetchTargetMember(interaction, user, { allowBots: true });
    const executor = await interaction.guild.members.fetch(interaction.user.id);
    if (interaction.guild.ownerId !== interaction.user.id && role.position >= executor.roles.highest.position) {
      throw new Error('O cargo escolhido é igual ou superior ao teu cargo mais elevado.');
    }

    if (role.id === interaction.guild.id || role.managed) throw new Error('Esse cargo não pode ser gerido pelo Tico.');
    if (!role.editable) throw new Error('O cargo está acima do cargo mais elevado do Tico ou não pode ser editado.');
    if (action === 'add' && role.permissions.has(PermissionFlagsBits.Administrator)) {
      throw new Error('Por segurança, o Tico não atribui cargos com permissão de Administrador.');
    }

    if (action === 'add') await target.roles.add(role, `Cargo atribuído por ${interaction.user.tag}`);
    else await target.roles.remove(role, `Cargo removido por ${interaction.user.tag}`);

    const verb = action === 'add' ? 'recebeu' : 'perdeu';
    await logModeration(interaction.guild, {
      title: action === 'add' ? '🏷️ Cargo atribuído' : '🏷️ Cargo removido',
      description: `**${user.tag}** ${verb} o cargo **${role.name}**.`,
      targetId: user.id,
      moderatorId: interaction.user.id,
      reason: action === 'add' ? 'Atribuição de cargo' : 'Remoção de cargo',
      color: 0x5865F2,
    });
    return replyEphemeral(interaction, `✅ ${user.tag} ${verb} o cargo **${role.name}**.`);
  },
};
