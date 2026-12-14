import {SlashCommandBuilder,PermissionFlagsBits,ChannelType} from 'discord.js';
import {serverTagRoleCommand} from './serverTagRole.js';
const admin=PermissionFlagsBits.ManageGuild;
export const commandDefinitions=[
new SlashCommandBuilder().setName('rank').setDescription('View your PlayHouse level and XP').addUserOption(o=>o.setName('member').setDescription('Member to view').setRequired(false)),
new SlashCommandBuilder().setName('leaderboard').setDescription('View the PlayHouse level leaderboard'),
new SlashCommandBuilder().setName('xp-reset-server').setDescription('Reset all XP for every member in this server').setDefaultMemberPermissions(admin)
.addBooleanOption(o=>o.setName('confirm').setDescription('Confirm resetting all server XP').setRequired(true)),
new SlashCommandBuilder().setName('xp-reset-member').setDescription('Reset one member’s XP to zero').setDefaultMemberPermissions(admin)
.addUserOption(o=>o.setName('member').setDescription('Member whose XP will be reset').setRequired(true))
.addBooleanOption(o=>o.setName('confirm').setDescription('Confirm resetting this member’s XP').setRequired(true)),
new SlashCommandBuilder().setName('xp-give-member').setDescription('Give XP to one member').setDefaultMemberPermissions(admin)
.addUserOption(o=>o.setName('member').setDescription('Member receiving XP').setRequired(true))
.addIntegerOption(o=>o.setName('amount').setDescription('XP amount to add').setMinValue(1).setMaxValue(10000000).setRequired(true)),
new SlashCommandBuilder().setName('xp-give-role').setDescription('Give XP to every member with a role').setDefaultMemberPermissions(admin)
.addRoleOption(o=>o.setName('role').setDescription('Role whose members receive XP').setRequired(true))
.addIntegerOption(o=>o.setName('amount').setDescription('XP amount to add to each member').setMinValue(1).setMaxValue(10000000).setRequired(true)),
new SlashCommandBuilder().setName('level-config').setDescription('View current leveling configuration').setDefaultMemberPermissions(admin),
new SlashCommandBuilder().setName('level-channel').setDescription('Add or remove an XP channel').setDefaultMemberPermissions(admin)
.addStringOption(o=>o.setName('type').setDescription('XP activity').setRequired(true).addChoices({name:'Chat XP',value:'chat'},{name:'Announcement Reaction XP',value:'reaction'},{name:'Voice XP',value:'voice'}))
.addStringOption(o=>o.setName('action').setDescription('Add or remove').setRequired(true).addChoices({name:'Add',value:'add'},{name:'Remove',value:'remove'}))
.addChannelOption(o=>o.setName('channel').setDescription('Choose channel').setRequired(true)),
new SlashCommandBuilder().setName('level-announcement-channel').setDescription('Choose level-up announcement channel').setDefaultMemberPermissions(admin)
.addChannelOption(o=>o.setName('channel').setDescription('Announcement channel').addChannelTypes(ChannelType.GuildText,ChannelType.GuildAnnouncement).setRequired(true)),
new SlashCommandBuilder().setName('level-milestone-role').setDescription('Set a milestone reward role').setDefaultMemberPermissions(admin)
.addIntegerOption(o=>o.setName('level').setDescription('Milestone level').setRequired(true).addChoices(...[5,10,25,50,100].map(level=>({name:`Level ${level}`,value:level}))))
.addRoleOption(o=>o.setName('role').setDescription('Role to assign').setRequired(true))
].map(c=>c.toJSON());
commandDefinitions.push(serverTagRoleCommand);
