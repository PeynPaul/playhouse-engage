import { Client, Events, GatewayIntentBits, EmbedBuilder, REST, Routes } from 'discord.js';
import { commandDefinitions } from './commands/definitions.js';
import { config } from './config.js';
import { getProfile, getLeaderboard, claimDaily, awardPoints, convertXpToPoints } from './services/economy.js';
import { createReward, listRewards, redeemReward, listPendingRedemptions, reviewRedemption, searchRewardChoices, searchPendingRedemptionChoices } from './services/shop.js';
import { registerMessageCreate } from './events/messageCreate.js';
import { registerVoiceXp } from './events/voiceXp.js';
import './db/database.js';
import { handleSocialQuestCommand } from './commands/socialQuest.js';
import { searchSocialCampaignChoices } from './services/socialQuest.js';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildVoiceStates]
});

registerMessageCreate(client);
registerVoiceXp(client);

client.once(Events.ClientReady, async ready => {
  console.log(`PlayHouse Engage online as ${ready.user.tag}`);
  // Keep this bot exclusive to the configured PlayHouse server.
  for (const guild of ready.guilds.cache.values()) {
    if (guild.id !== config.guildId) {
      try {
        console.warn(`Leaving unauthorized server ${guild.id} (${guild.name}).`);
        await guild.leave();
      } catch (error) {
        console.error(`Could not leave unauthorized server ${guild.id}:`, error);
      }
    }
  }
  try {
    const rest = new REST({ version: '10' }).setToken(config.token);
    await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body: commandDefinitions });
    console.log(`Automatically registered ${commandDefinitions.length} PlayHouse Engage slash commands in guild ${config.guildId}.`);
  } catch (error) {
    console.error('Automatic slash-command registration failed:', error);
  }
});

// Immediately leave any server other than the configured PlayHouse guild.
client.on(Events.GuildCreate, async guild => {
  if (guild.id === config.guildId) return;
  try {
    console.warn(`Bot was added to unauthorized server ${guild.id} (${guild.name}); leaving now.`);
    await guild.leave();
  } catch (error) {
    console.error(`Could not leave unauthorized server ${guild.id}:`, error);
  }
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.guildId) return;
  if (interaction.isAutocomplete()) {
    if (interaction.commandName.startsWith('social-') && interaction.options.getFocused(true).name === 'campaign') {
      try {
        await interaction.respond(searchSocialCampaignChoices(interaction.guildId, interaction.options.getFocused()));
      } catch (error) {
        console.error('Social Quest campaign autocomplete error:', error);
        await interaction.respond([]);
      }
      return;
    }
    if (interaction.commandName === 'redemption-review' && interaction.options.getFocused(true).name === 'redemption') {
      try {
        await interaction.respond(searchPendingRedemptionChoices(interaction.guildId, interaction.options.getFocused()));
      } catch (error) {
        console.error('Redemption autocomplete error:', error);
        await interaction.respond([]);
      }
      return;
    }
    if (interaction.commandName === 'buy' && interaction.options.getFocused(true).name === 'reward') {
      try {
        await interaction.respond(searchRewardChoices(interaction.guildId, interaction.options.getFocused()));
      } catch (error) {
        console.error('Shop autocomplete error:', error);
        await interaction.respond([]);
      }
    }
    return;
  }
  if (!interaction.isChatInputCommand()) return;
  try {
    if (await handleSocialQuestCommand(interaction, client)) return;
    if (interaction.commandName === 'profile') {
      const target = interaction.options.getUser('member') || interaction.user;
      const p = getProfile(interaction.guildId, target.id);
      const level = Math.floor(Math.sqrt(p.xp / 100));
      const embed = new EmbedBuilder().setColor(0xF97316).setTitle(`${target.username}'s PlayHouse Profile`)
        .setThumbnail(target.displayAvatarURL()).addFields(
          { name: 'Level', value: String(level), inline: true },
          { name: 'Total XP', value: p.xp.toLocaleString(), inline: true },
          { name: 'Chat XP', value: p.chat_xp.toLocaleString(), inline: true },
          { name: 'Voice XP', value: p.voice_xp.toLocaleString(), inline: true },
          { name: 'Points', value: p.points.toLocaleString(), inline: true },
          { name: 'Messages', value: p.message_count.toLocaleString(), inline: true }
        ).setFooter({ text: 'PlayHouse Engage' });
      return interaction.reply({ embeds: [embed] });
    }

    if (interaction.commandName === 'leaderboard') {
      const rows = getLeaderboard(interaction.guildId, 10);
      if (!rows.length) return interaction.reply('No engagement data yet. Start chatting to appear here!');
      const lines = await Promise.all(rows.map(async (r, i) => {
        let name = `<@${r.user_id}>`;
        try { const u = await client.users.fetch(r.user_id); name = u.username; } catch {}
        return `**${i + 1}. ${name}** — ${r.xp.toLocaleString()} XP · ${r.points.toLocaleString()} points`;
      }));
      const embed = new EmbedBuilder().setColor(0xF97316).setTitle('🏆 PlayHouse Leaderboard')
        .setDescription(lines.join('\n')).setFooter({ text: 'Ranked by total XP' });
      return interaction.reply({ embeds: [embed] });
    }

    if (interaction.commandName === 'reward-create') {
      if (!interaction.memberPermissions?.has('ManageGuild')) {
        return interaction.reply({ content: 'You need Manage Server permission to use this command.', ephemeral: true });
      }
      const id = createReward(
        interaction.guildId,
        interaction.options.getString('name', true),
        interaction.options.getString('description', true),
        interaction.options.getInteger('cost', true),
        interaction.options.getInteger('stock') ?? null,
        interaction.user.id
      );
      return interaction.reply({ content: `✅ Shop reward **#${id}** created! Members can browse it with /shop.`, ephemeral: true });
    }

    if (interaction.commandName === 'shop') {
      const rows = listRewards(interaction.guildId);
      if (!rows.length) {
        return interaction.reply({ content: 'The PlayHouse Shop is currently empty. Check back soon!', ephemeral: true });
      }
      const lines = rows.map(item =>
        `**#${item.id} · ${item.name}** — **${item.cost_points.toLocaleString()} points**\n${item.description}\nStock: ${item.stock === null ? 'Unlimited' : item.stock}`
      );
      const embed = new EmbedBuilder().setColor(0xF97316).setTitle('🛍️ PlayHouse Rewards Shop')
        .setDescription(lines.join('\n\n').slice(0, 4000))
        .setFooter({ text: 'Use /buy and select a reward from the dropdown.' });
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (interaction.commandName === 'buy') {
      const result = redeemReward(
        interaction.guildId,
        Number.parseInt(interaction.options.getString('reward', true), 10),
        interaction.user.id
      );
      return interaction.reply({
        content: result.ok ? `✅ ${result.message}` : `⚠️ ${result.message}`,
        ephemeral: true
      });
    }

    if (interaction.commandName === 'redemptions') {
      if (!interaction.memberPermissions?.has('ManageGuild')) {
        return interaction.reply({ content: 'You need Manage Server permission to use this command.', ephemeral: true });
      }
      const rows = listPendingRedemptions(interaction.guildId);
      if (!rows.length) {
        return interaction.reply({ content: 'There are no pending shop redemptions.', ephemeral: true });
      }
      const lines = rows.map(row =>
        `**#${row.id}** · <@${row.user_id}> — ${row.name} (${row.cost_points.toLocaleString()} points) · ${row.created_at}`
      );
      const embed = new EmbedBuilder().setColor(0xF97316).setTitle('📦 Pending Shop Redemptions')
        .setDescription(lines.join('\n').slice(0, 4000));
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (interaction.commandName === 'redemption-review') {
      if (!interaction.memberPermissions?.has('ManageGuild')) {
        return interaction.reply({ content: 'You need Manage Server permission to use this command.', ephemeral: true });
      }
      const result = reviewRedemption(
        interaction.guildId,
        Number.parseInt(interaction.options.getString('redemption', true), 10),
        interaction.user.id,
        interaction.options.getBoolean('approve', true)
      );
      if (result.ok && interaction.options.getBoolean('approve', true)) {
        try {
          const channel = await client.channels.fetch(config.redemptionAnnouncementChannelId);
          if (!channel?.isTextBased() || !channel.guild || channel.guild.id !== interaction.guildId) {
            throw new Error('Configured redemption announcement channel is unavailable or belongs to another server.');
          }
          const { id, userId, rewardName, costPoints } = result.redemption;
          const embed = new EmbedBuilder()
            .setColor(0x22C55E)
            .setTitle('🎉 Reward Redemption Approved!')
            .setDescription(`<@${userId}>, your PlayHouse reward is approved and ready to claim!`)
            .addFields(
              { name: 'Reward', value: rewardName, inline: true },
              { name: 'Redemption', value: `#${id}`, inline: true },
              { name: 'Points', value: costPoints.toLocaleString(), inline: true },
              { name: 'How to claim', value: 'Please create a ticket using our existing Support Ticket system. Select **Reward Claim** if available, and include your redemption number so our team can assist you.' }
            )
            .setFooter({ text: 'PlayHouse Rewards · Keep your redemption number for reference' })
            .setTimestamp();
          await channel.send({ content: `<@${userId}>`, embeds: [embed], allowedMentions: { users: [userId] } });
        } catch (error) {
          console.error('Redemption approval announcement failed:', error);
          return interaction.reply({
            content: `⚠️ Redemption #${result.redemption.id} was approved, but I could not post the announcement. Please check the announcement channel setting and bot permissions.`,
            ephemeral: true
          });
        }
      }
      return interaction.reply({
        content: result.ok ? `✅ ${result.message}${interaction.options.getBoolean('approve', true) ? ' The member has been notified in the redemption announcement channel.' : ''}` : `⚠️ ${result.message}`,
        ephemeral: true
      });
    }

    if (interaction.commandName === 'convert-xp') {
      const xpAmount = interaction.options.getInteger('xp_amount', true);
      const result = convertXpToPoints(interaction.guildId, interaction.user.id, xpAmount);
      if (!result.ok) return interaction.reply({ content: `⚠️ ${result.message}`, ephemeral: true });
      return interaction.reply({
        content: `🔄 **XP conversion successful!**\nSpent: **${result.xpSpent.toLocaleString()} XP**\nReceived: **${result.pointsEarned.toLocaleString()} Points**\nRemaining XP: **${result.xpBalance.toLocaleString()}**\nNew Points balance: **${result.pointsBalance.toLocaleString()}**\n\nRate: **10 XP = 1 Point**`,
        ephemeral: true
      });
    }

    if (interaction.commandName === 'daily') {
      const result = claimDaily(interaction.guildId, interaction.user.id, config.dailyRewardPoints);
      if (!result.ok) return interaction.reply({ content: `You already claimed today's reward. Balance: **${result.balance} points**.`, ephemeral: true });
      return interaction.reply({ content: `🎁 You claimed **${config.dailyRewardPoints} points**! New balance: **${result.balance} points**.` });
    }

    if (interaction.commandName === 'admin-award') {
      if (!interaction.memberPermissions?.has('ManageGuild')) {
        return interaction.reply({ content: 'You need Manage Server permission to use this command.', ephemeral: true });
      }
      const member = interaction.options.getUser('member', true);
      const amount = interaction.options.getInteger('amount', true);
      const reason = interaction.options.getString('reason', true);
      awardPoints(interaction.guildId, member.id, amount, reason, interaction.user.id);
      return interaction.reply(`✅ Awarded **${amount} points** to ${member}. Reason: ${reason}`);
    }
  } catch (error) {
    console.error('Command error:', error);
    const payload = { content: 'Something went wrong. Please try again or contact a PlayHouse admin.', ephemeral: true };
    if (interaction.deferred) await interaction.editReply(payload);
    else if (interaction.replied) await interaction.followUp(payload);
    else await interaction.reply(payload);
  }
});

client.login(config.token);
