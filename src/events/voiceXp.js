import {Events,ChannelType} from 'discord.js';
import {awardVoiceXp,getChannels} from '../services/leveling.js';
import {announceLevelUp} from './levelUp.js';

async function tick(client){
  for(const guild of client.guilds.cache.values()){
    const configuredIds=new Set(getChannels(guild.id,'voice'));
    const eligibleChannels=[...guild.channels.cache.values()].filter(channel=>
      channel.isVoiceBased() && (configuredIds.has(channel.id) || (channel.parentId && configuredIds.has(channel.parentId)))
    );
    for(const channel of eligibleChannels){
      const people=[...channel.members.values()].filter(member=>
        !member.user.bot && !member.voice.selfDeaf && !member.voice.serverDeaf && !member.voice.afk
      );
      if(people.length<2)continue;
      for(const member of people){
        const result=awardVoiceXp(guild.id,member.id);
        if(result?.newLevel>result.oldLevel)await announceLevelUp(client,guild,member,result);
      }
    }
  }
}

export function registerVoiceXp(client){
  client.once(Events.ClientReady,()=>{
    const timer=setInterval(()=>tick(client).catch(error=>console.error('Voice XP error:',error)),300000);
    timer.unref?.();
    console.log('Voice XP scheduler started: 10 XP every 5 minutes in configured voice channels/categories.');
  });
}
