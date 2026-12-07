import {Events} from 'discord.js';
import {awardVoiceXp,getChannels} from '../services/leveling.js';
import {announceLevelUp} from './levelUp.js';
async function tick(client){
for(const guild of client.guilds.cache.values()) for(const id of getChannels(guild.id,'voice')){
const channel=guild.channels.cache.get(id); if(!channel?.isVoiceBased())continue;
const people=[...channel.members.values()].filter(m=>!m.user.bot&&!m.voice.selfDeaf&&!m.voice.serverDeaf&&!m.voice.afk);
if(people.length<2)continue;
for(const member of people){const result=awardVoiceXp(guild.id,member.id);if(result?.newLevel>result.oldLevel)await announceLevelUp(client,guild,member,result);}
}}
export function registerVoiceXp(client){client.once(Events.ClientReady,()=>{const timer=setInterval(()=>tick(client).catch(e=>console.error('Voice XP error:',e)),300000);timer.unref?.();console.log('Voice XP scheduler started: 10 XP every 5 minutes.');});}
