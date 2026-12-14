import {Client,Events,GatewayIntentBits,Partials,EmbedBuilder,REST,Routes,ChannelType} from 'discord.js';
import {commandDefinitions} from './commands/definitions.js';
import {config} from './config.js';
import {registerMessageCreate} from './events/messageCreate.js';
import {registerVoiceXp} from './events/voiceXp.js';
import {registerReactionXp} from './events/reactionAdd.js';
import {profileEmbedData,getLeaderboard,levelForXp,getChannels,setChannel,setAnnouncementChannel,getAnnouncementChannel,setMilestoneRole,getMilestoneRoles,resetMemberXp,resetServerXp,awardAdminXp} from './services/leveling.js';
import {announceLevelUp} from './events/levelUp.js';
import {registerServerTagRole,getServerTagRole,setServerTagRole,syncServerTagMembers} from './events/serverTagRole.js';
import './db/database.js';
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMessages,GatewayIntentBits.GuildMessageReactions,GatewayIntentBits.GuildVoiceStates,GatewayIntentBits.GuildMembers],partials:[Partials.Message,Partials.Channel,Partials.Reaction,Partials.User]});
registerMessageCreate(client);registerVoiceXp(client);registerReactionXp(client);registerServerTagRole(client);
client.once(Events.ClientReady,async ready=>{
console.log(`PlayHouse Leveling online as ${ready.user.tag}`);
const homeGuild=ready.guilds.cache.get(config.guildId);
if(homeGuild&&getServerTagRole(config.guildId)){try{const sync=await syncServerTagMembers(homeGuild);console.log(`Server Tag role sync: +${sync.added} / -${sync.removed} / ${sync.unchanged} unchanged / ${sync.failed} failed.`);}catch(error){console.error('Startup Server Tag role sync failed:',error);}}
for(const guild of ready.guilds.cache.values())if(guild.id!==config.guildId)await guild.leave().catch(console.error);
try{const rest=new REST({version:'10'}).setToken(config.token);await rest.put(Routes.applicationGuildCommands(config.clientId,config.guildId),{body:commandDefinitions});console.log('PlayHouse Leveling slash commands registered.');}catch(e){console.error('Command registration failed:',e);}
});
client.on(Events.GuildCreate,async guild=>{if(guild.id!==config.guildId)await guild.leave().catch(console.error);});
client.on(Events.InteractionCreate,async i=>{
if(!i.isChatInputCommand()||!i.guildId)return;
try{
if(i.commandName==='server-tag-role'){
const sub=i.options.getSubcommand();
if(sub==='set'){
const role=i.options.getRole('role',true),me=await i.guild.members.fetchMe();
if(role.id===i.guildId||role.managed)return i.reply({content:'Choose a regular member role, not @everyone or an integration-managed role.',ephemeral:true});
if(!me.permissions.has('ManageRoles'))return i.reply({content:'I need the Manage Roles permission to assign Server Tag roles.',ephemeral:true});
if(role.position>=me.roles.highest.position)return i.reply({content:'Move the bot role above the selected role in Server Settings → Roles.',ephemeral:true});
setServerTagRole(i.guildId,role.id);
return i.reply({content:role.toString()+' will now be automatically assigned to members displaying this server’s official Server Tag and removed when they stop displaying it. Run /server-tag-role sync to update current members.',ephemeral:true});
}
if(sub==='sync'){
await i.deferReply({ephemeral:true});
const result=await syncServerTagMembers(i.guild);
return i.editReply('Server Tag role sync complete. Added: **'+result.added+'** · Removed: **'+result.removed+'** · Already correct: **'+result.unchanged+'** · Failed: **'+result.failed+'**.');
}
}
if(i.commandName==='xp-reset-server'){
if(!i.options.getBoolean('confirm',true))return i.reply({content:'Reset cancelled. No XP was changed.',ephemeral:true});
await i.deferReply({ephemeral:true});
const members=await i.guild.members.fetch();
const roleIds=getMilestoneRoles(i.guildId).map(r=>r.role_id);
const count=resetServerXp(i.guildId);
if(roleIds.length){for(const member of members.values()){const remove=roleIds.filter(id=>member.roles.cache.has(id));if(remove.length)await member.roles.remove(remove,'Server-wide XP reset').catch(error=>console.error(`Could not remove milestone roles from ${member.id}:`,error));}}
return i.editReply(`⚠️ Server XP reset complete. **${count.toLocaleString()} member records** had their XP cleared. Configured milestone roles were also removed. Message counts and historical reaction claims were kept.`);
}
if(i.commandName==='xp-reset-member'){
const user=i.options.getUser('member',true),targetMember=await i.guild.members.fetch(user.id).catch(()=>null);
if(!targetMember)return i.reply({content:'That user is not a member of this server.',ephemeral:true});
if(!i.options.getBoolean('confirm',true))return i.reply({content:'Reset cancelled. No XP was changed.',ephemeral:true});
resetMemberXp(i.guildId,user.id);
const roleIds=getMilestoneRoles(i.guildId).map(r=>r.role_id).filter(id=>targetMember.roles.cache.has(id));
if(roleIds.length)await targetMember.roles.remove(roleIds,'Member XP reset').catch(error=>console.error(`Could not remove milestone roles from ${targetMember.id}:`,error));
return i.reply({content:`⚠️ Reset ${user}'s XP to **0**. Their configured milestone roles were removed.`,ephemeral:true});
}
if(i.commandName==='xp-give-member'){
const user=i.options.getUser('member',true),amount=i.options.getInteger('amount',true),member=await i.guild.members.fetch(user.id).catch(()=>null);
if(!member)return i.reply({content:'That user is not a member of this server.',ephemeral:true});
const result=awardAdminXp(i.guildId,user.id,amount);
if(result.newLevel>result.oldLevel)await announceLevelUp(client,i.guild,member,result);
return i.reply({content:`✅ Added **${amount.toLocaleString()} XP** to ${user}. New total: **${result.totalXp.toLocaleString()} XP** (Level ${result.newLevel}).`,ephemeral:true});
}
if(i.commandName==='xp-give-role'){
const role=i.options.getRole('role',true),amount=i.options.getInteger('amount',true);
if(role.id===i.guildId)return i.reply({content:'Choose a member role, not @everyone.',ephemeral:true});
await i.deferReply({ephemeral:true});
const members=await i.guild.members.fetch(),recipients=[...members.values()].filter(member=>!member.user.bot&&member.roles.cache.has(role.id));
let leveledUp=0;
for(const member of recipients){const result=awardAdminXp(i.guildId,member.id,amount);if(result.newLevel>result.oldLevel){leveledUp++;await announceLevelUp(client,i.guild,member,result);}}
return i.editReply(`✅ Added **${amount.toLocaleString()} XP each** to **${recipients.length.toLocaleString()} members** with ${role}. ${leveledUp} member(s) leveled up.`);
}
if(i.commandName==='level-config'){
const lines=['chat','reaction','voice'].map(type=>{const ids=getChannels(i.guildId,type);const label=type==='chat'?'Chat XP':type==='reaction'?'Announcement Reaction XP':'Voice XP';return `**${label}:** ${ids.length?ids.map(id=>`<#${id}>`).join(', '):'Not configured'}`;});
const announcement=getAnnouncementChannel(i.guildId),roles=getMilestoneRoles(i.guildId).map(r=>`Level ${r.level}: <@&${r.role_id}>`);
const embed=new EmbedBuilder().setColor(0xF97316).setTitle('PlayHouse Leveling Configuration').setDescription([...lines,`**Level-up announcements:** ${announcement?`<#${announcement}>`:'Not configured'}`,`**Milestone roles:** ${roles.length?roles.join(' · '):'Not configured'}`].join('\n\n')).addFields({name:'XP rewards',value:'Chat: 5 XP (2-minute cooldown)\nReaction: 15 XP (once per announcement)\nVoice: 10 XP per 5 minutes\nDaily cap: None'});
return i.reply({embeds:[embed],ephemeral:true});
}
if(i.commandName==='level-channel'){
const type=i.options.getString('type',true),action=i.options.getString('action',true),channel=i.options.getChannel('channel',true);
const valid=type==='voice'?(channel.isVoiceBased()||channel.type===ChannelType.GuildCategory):channel.isTextBased();
if(!valid)return i.reply({content:type==='voice'?'Choose a voice channel or its parent category.':'Choose a text-based channel.',ephemeral:true});
setChannel(i.guildId,channel.id,type,action==='add');
return i.reply({content:action==='add'?`Added ${channel} to ${type} XP.`:`Removed ${channel} from ${type} XP.`,ephemeral:true});
}
if(i.commandName==='level-announcement-channel'){const channel=i.options.getChannel('channel',true);setAnnouncementChannel(i.guildId,channel.id);return i.reply({content:`Level-up announcements will be posted in ${channel}.`,ephemeral:true});}
if(i.commandName==='level-milestone-role'){
const level=i.options.getInteger('level',true),role=i.options.getRole('role',true),me=await i.guild.members.fetchMe();
if(role.managed||role.position>=me.roles.highest.position)return i.reply({content:'The bot role must be above the selected milestone role. Move it higher in Server Settings → Roles.',ephemeral:true});
setMilestoneRole(i.guildId,level,role.id);return i.reply({content:`${role} is now the Level ${level} reward role.`,ephemeral:true});
}
if(i.commandName==='rank'){
const user=i.options.getUser('member')||i.user,p=profileEmbedData(i.guildId,user.id),progress=p.nextLevelXp===null?'MAX LEVEL':`${p.xp.toLocaleString()} / ${p.nextLevelXp.toLocaleString()} XP (${p.progress}%)`;
const embed=new EmbedBuilder().setColor(0xF97316).setTitle(`${user.username}'s PlayHouse Rank`).setThumbnail(user.displayAvatarURL()).addFields({name:'Level',value:String(p.level),inline:true},{name:'Total XP',value:p.xp.toLocaleString(),inline:true},{name:'Next Level',value:progress,inline:false},{name:'Chat XP',value:p.chatXp.toLocaleString(),inline:true},{name:'Reaction XP',value:p.reactionXp.toLocaleString(),inline:true},{name:'Voice XP',value:p.voiceXp.toLocaleString(),inline:true}).setFooter({text:'PlayHouse Leveling'});
return i.reply({embeds:[embed]});
}
if(i.commandName==='leaderboard'){
const rows=getLeaderboard(i.guildId,10);if(!rows.length)return i.reply('No XP earned yet. Start participating to appear here!');
const lines=await Promise.all(rows.map(async(row,n)=>{let name=`<@${row.user_id}>`;try{name=(await client.users.fetch(row.user_id)).username;}catch{}return `**${n+1}. ${name}** — Level ${levelForXp(row.xp)} · ${row.xp.toLocaleString()} XP`;}));
return i.reply({embeds:[new EmbedBuilder().setColor(0xF97316).setTitle('🏆 PlayHouse Level Leaderboard').setDescription(lines.join('\n')).setFooter({text:'Ranked by total XP'})]});
}
}catch(error){console.error('Command error:',error);const payload={content:'Something went wrong. Please try again or contact a PlayHouse admin.',ephemeral:true};if(i.deferred)await i.editReply(payload);else if(i.replied)await i.followUp(payload);else await i.reply(payload);}
});
client.login(config.token);
