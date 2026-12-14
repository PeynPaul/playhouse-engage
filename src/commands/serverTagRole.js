import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';

export const serverTagRoleCommand = new SlashCommandBuilder()
  .setName('server-tag-role')
  .setDescription('Configure automatic roles for members displaying the official server tag')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand(sub => sub
    .setName('set')
    .setDescription('Choose the role given to members displaying this server tag')
    .addRoleOption(option => option
      .setName('role')
      .setDescription('Role to automatically assign and remove')
      .setRequired(true)))
  .addSubcommand(sub => sub
    .setName('sync')
    .setDescription('Check current members and correct their Server Tag roles'))
  .toJSON();
