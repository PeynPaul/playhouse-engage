import { Events } from 'discord.js';
import { recordMessage } from '../services/engagement.js';
import { config } from '../config.js';
import { hasPlayHouseServerTag } from '../services/xpPolicy.js';

export function registerMessageCreate(client) {
  client.on(Events.MessageCreate, message => {
    if (!message.guild || message.author.bot || message.webhookId) return;
    if (message.channelId !== config.generalChatChannelId) return;
    recordMessage(message.guild.id, message.author.id, hasPlayHouseServerTag(message.member?.user || message.author, message.guild.id));
  });
}
