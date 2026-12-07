import {Events} from 'discord.js';
import {awardChatXp,getChannels} from '../services/leveling.js';
import {announceLevelUp} from './levelUp.js';
export function registerMessageCreate(client){
client.on(Events.MessageCreate,async message=>{
if(!message.guild||message.author.bot||message.webhookId)return;
if(!getChannels(message.guild.id,'chat').includes(message.channelId))return;
const result=awardChatXp(message.guild.id,message.author.id);
if(result?.newLevel>result.oldLevel) await announceLevelUp(client,message.guild,message.member,result);
});
}
