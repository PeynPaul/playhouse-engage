import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';

export const commandDefinitions = [
  new SlashCommandBuilder().setName('profile').setDescription('View your PlayHouse Engage profile')
    .addUserOption(o => o.setName('member').setDescription('Member to view').setRequired(false)),
  new SlashCommandBuilder().setName('leaderboard').setDescription('View the PlayHouse XP leaderboard'),
  new SlashCommandBuilder().setName('daily').setDescription('Claim your daily PlayHouse points'),
  new SlashCommandBuilder().setName('convert-xp').setDescription('Convert your XP into PlayHouse Points (10 XP = 1 Point)')
    .addIntegerOption(o => o.setName('xp_amount').setDescription('Amount of XP to convert (must be a multiple of 10)').setMinValue(10).setMaxValue(2147483647).setRequired(true)),
  new SlashCommandBuilder().setName('reward-create').setDescription('Add an item to the points shop')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('name').setDescription('Reward name').setMaxLength(80).setRequired(true))
    .addStringOption(o => o.setName('description').setDescription('Reward description').setMaxLength(500).setRequired(true))
    .addIntegerOption(o => o.setName('cost').setDescription('Point cost').setMinValue(1).setMaxValue(1000000).setRequired(true))
    .addIntegerOption(o => o.setName('stock').setDescription('Available stock; omit for unlimited').setMinValue(0).setRequired(false)),
  new SlashCommandBuilder().setName('shop').setDescription('Browse available PlayHouse rewards'),
  new SlashCommandBuilder().setName('buy').setDescription('Buy a reward using points')
    .addStringOption(o => o.setName('reward').setDescription('Choose a reward from the shop').setRequired(true).setAutocomplete(true)),
  new SlashCommandBuilder().setName('redemptions').setDescription('List pending reward redemptions')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('redemption-review').setDescription('Approve or reject a reward redemption')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('redemption').setDescription('Search and select a pending redemption').setRequired(true).setAutocomplete(true))
    .addBooleanOption(o => o.setName('approve').setDescription('Approve this redemption?').setRequired(true)),
  new SlashCommandBuilder().setName('admin-award').setDescription('Award points to a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addUserOption(o => o.setName('member').setDescription('Member receiving points').setRequired(true))
    .addIntegerOption(o => o.setName('amount').setDescription('Points to award').setMinValue(1).setMaxValue(100000).setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason for the award').setMaxLength(250).setRequired(true)),
  new SlashCommandBuilder().setName('social-create').setDescription('Create an instant-reward X engagement campaign')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('post_url').setDescription('Public X post URL').setMaxLength(300).setRequired(true))
    .addStringOption(o => o.setName('deadline').setDescription('How long the campaign stays active').setRequired(true)
      .addChoices(
        { name: '24 hours', value: '24h' },
        { name: '48 hours', value: '48h' },
        { name: '72 hours', value: '72h' }
      )),
  new SlashCommandBuilder().setName('social-quests').setDescription('View active Social Quest campaigns'),
  new SlashCommandBuilder().setName('social-submit').setDescription('Submit your X engagement and receive points instantly')
    .addStringOption(o => o.setName('campaign').setDescription('Choose a Social Quest campaign').setRequired(true).setAutocomplete(true))
    .addStringOption(o => o.setName('x_username').setDescription('Your X username, without @').setMaxLength(15).setRequired(true))
    .addBooleanOption(o => o.setName('liked').setDescription('I liked the campaign post').setRequired(true))
    .addBooleanOption(o => o.setName('reposted').setDescription('I reposted the campaign post').setRequired(true))
    .addBooleanOption(o => o.setName('commented').setDescription('I replied to the campaign post').setRequired(true))
    .addStringOption(o => o.setName('comment_url').setDescription('Link to your X reply (required if you commented)').setMaxLength(300).setRequired(false))
    .addAttachmentOption(o => o.setName('proof').setDescription('Upload a screenshot showing your X engagement').setRequired(true)),
  new SlashCommandBuilder().setName('social-leaderboard').setDescription('View campaign Social Quest rankings')
    .addStringOption(o => o.setName('campaign').setDescription('Choose a Social Quest campaign').setRequired(true).setAutocomplete(true)),
  new SlashCommandBuilder().setName('social-submissions').setDescription('View member screenshot submissions')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('campaign').setDescription('Choose a Social Quest campaign').setRequired(true).setAutocomplete(true))
].map(command => command.toJSON());
