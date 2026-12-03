import { Events } from 'discord.js';
import { recordMessage } from '../services/engagement.js';

export function registerMessageCreate(client) {
  client.on(Events.MessageCreate, message => {
    if (!message.guild || message.author.bot || message.webhookId) return;
    recordMessage(message.guild.id, message.author.id);
  });
}
