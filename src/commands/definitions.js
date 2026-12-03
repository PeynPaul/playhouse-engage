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
  new SlashCommandBuilder().setName('redeem').setDescription('Redeem a reward using points')
    .addIntegerOption(o => o.setName('id').setDescription('Reward item ID').setMinValue(1).setRequired(true)),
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
    .addStringOption(o => o.setName('reason').setDescription('Reason for the award').setMaxLength(250).setRequired(true)),
  new SlashCommandBuilder().setName('social-create').setDescription('Create a manual-verification X engagement campaign')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('title').setDescription('Campaign title').setMaxLength(80).setRequired(true))
    .addStringOption(o => o.setName('post_url').setDescription('Public X post URL').setMaxLength(300).setRequired(true))
    .addIntegerOption(o => o.setName('like_points').setDescription('Points for a verified like').setMinValue(0).setMaxValue(100000).setRequired(true))
    .addIntegerOption(o => o.setName('repost_points').setDescription('Points for a verified repost').setMinValue(0).setMaxValue(100000).setRequired(true))
    .addIntegerOption(o => o.setName('comment_points').setDescription('Points for a verified reply').setMinValue(0).setMaxValue(100000).setRequired(true))
    .addIntegerOption(o => o.setName('bonus_points').setDescription('Bonus for all three actions').setMinValue(0).setMaxValue(100000).setRequired(true))
    .addStringOption(o => o.setName('deadline').setDescription('Optional ISO date/time, e.g. 2027-01-01T23:59:00+08:00').setMaxLength(40).setRequired(false)),
  new SlashCommandBuilder().setName('social-quests').setDescription('View active Social Quest campaigns'),
  new SlashCommandBuilder().setName('social-submit').setDescription('Submit your X engagement for admin verification')
    .addIntegerOption(o => o.setName('campaign_id').setDescription('Campaign ID').setMinValue(1).setRequired(true))
    .addStringOption(o => o.setName('x_username').setDescription('Your X username, without @').setMaxLength(15).setRequired(true))
    .addBooleanOption(o => o.setName('liked').setDescription('I liked the campaign post').setRequired(true))
    .addBooleanOption(o => o.setName('reposted').setDescription('I reposted the campaign post').setRequired(true))
    .addBooleanOption(o => o.setName('commented').setDescription('I replied to the campaign post').setRequired(true))
    .addStringOption(o => o.setName('proof_url').setDescription('Public link to your X reply or screenshot evidence').setMaxLength(500).setRequired(true)),
  new SlashCommandBuilder().setName('social-pending').setDescription('View pending Social Quest submissions')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('social-review').setDescription('Approve or reject a Social Quest submission')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addIntegerOption(o => o.setName('claim_id').setDescription('Submission ID').setMinValue(1).setRequired(true))
    .addBooleanOption(o => o.setName('approve').setDescription('Approve this submission?').setRequired(true)),
  new SlashCommandBuilder().setName('social-leaderboard').setDescription('View campaign Social Quest rankings')
    .addIntegerOption(o => o.setName('campaign_id').setDescription('Campaign ID').setMinValue(1).setRequired(true))
].map(command => command.toJSON());
