import { Events } from 'discord.js';
import { recordMessage } from '../services/engagement.js';
import { config } from '../config.js';

export function registerMessageCreate(client) {
  client.on(Events.MessageCreate, message => {
    if (!message.guild || message.author.bot || message.webhookId) return;
    if (message.channelId !== config.generalChatChannelId) return;
    recordMessage(message.guild.id, message.author.id);
  });
}
