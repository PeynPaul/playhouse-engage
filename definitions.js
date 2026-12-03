import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';

export const commandDefinitions = [
  new SlashCommandBuilder().setName('profile').setDescription('View your PlayHouse Engage profile')
    .addUserOption(o => o.setName('member').setDescription('Member to view').setRequired(false)),
  new SlashCommandBuilder().setName('leaderboard').setDescription('View the PlayHouse XP leaderboard'),
  new SlashCommandBuilder().setName('daily').setDescription('Claim your daily PlayHouse points'),
  new SlashCommandBuilder().setName('missions').setDescription('View available engagement missions'),
  new SlashCommandBuilder().setName('mission-claim').setDescription('Submit a mission claim for review')
    .addIntegerOption(o => o.setName('id').setDescription('Mission ID').setMinValue(1).setRequired(true))
    .addStringOption(o => o.setName('proof').setDescription('Link or short proof (if required)').setMaxLength(1000).setRequired(false)),
  new SlashCommandBuilder().setName('mission-create').setDescription('Create a community mission')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('title').setDescription('Mission title').setMaxLength(80).setRequired(true))
    .addStringOption(o => o.setName('description').setDescription('Mission instructions').setMaxLength(500).setRequired(true))
    .addIntegerOption(o => o.setName('points').setDescription('Points on approval').setMinValue(0).setMaxValue(100000).setRequired(true)),
  new SlashCommandBuilder().setName('reward-create').setDescription('Add an item to the points shop')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('name').setDescription('Reward name').setMaxLength(80).setRequired(true))
    .addStringOption(o => o.setName('description').setDescription('Reward description').setMaxLength(500).setRequired(true))
    .addIntegerOption(o => o.setName('cost').setDescription('Point cost').setMinValue(1).setMaxValue(1000000).setRequired(true))
    .addIntegerOption(o => o.setName('stock').setDescription('Available stock; omit for unlimited').setMinValue(0).setRequired(false)),
  new SlashCommandBuilder().setName('shop').setDescription('Browse available PlayHouse rewards'),
  new SlashCommandBuilder().setName('redemptions').setDescription('List reward redemptions awaiting fulfillment')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('redeem').setDescription('Redeem a reward using points')
    .addIntegerOption(o => o.setName('id').setDescription('Reward item ID').setMinValue(1).setRequired(true)),
  new SlashCommandBuilder().setName('mission-pending').setDescription('List mission claims awaiting review')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('mission-review').setDescription('Approve or reject a mission claim')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addIntegerOption(o => o.setName('claim_id').setDescription('Claim ID').setMinValue(1).setRequired(true))
    .addBooleanOption(o => o.setName('approve').setDescription('Approve this claim?').setRequired(true)),
  new SlashCommandBuilder().setName('mission-pending').setDescription('List pending mission claims')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('redemptions').setDescription('List pending reward redemptions')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('redemption-review').setDescription('Approve or reject a reward redemption')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addIntegerOption(o => o.setName('redemption_id').setDescription('Redemption ID').setMinValue(1).setRequired(true))
    .addBooleanOption(o => o.setName('approve').setDescription('Approve this redemption?').setRequired(true)),
  new SlashCommandBuilder().setName('admin-award').setDescription('Award points to a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addUserOption(o => o.setName('member').setDescription('Member receiving points').setRequired(true))
    .addIntegerOption(o => o.setName('amount').setDescription('Points to award').setMinValue(1).setMaxValue(100000).setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason for the award').setMaxLength(250).setRequired(true))
].map(command => command.toJSON());
