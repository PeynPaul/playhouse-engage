import { Client, Events, GatewayIntentBits, EmbedBuilder } from 'discord.js';
import { config } from './config.js';
import { getProfile, getLeaderboard, claimDaily, awardPoints } from './services/economy.js';
import { createMission, listMissions, claimMission, reviewMission, listPendingClaims, searchMissionChoices } from './services/missions.js';
import { createReward, listRewards, redeemReward, listPendingRedemptions, reviewRedemption, searchRewardChoices } from './services/shop.js';
import { registerMessageCreate } from './events/messageCreate.js';
import { registerVoiceXp } from './events/voiceXp.js';
import './db/database.js';
import { handleSocialQuestCommand } from './commands/socialQuest.js';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildVoiceStates]
});

registerMessageCreate(client);
registerVoiceXp(client);

client.once(Events.ClientReady, ready => {
  console.log(`PlayHouse Engage online as ${ready.user.tag}`);
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.guildId) return;
  if (interaction.isAutocomplete()) {
    if (interaction.commandName === 'buy' && interaction.options.getFocused(true).name === 'reward') {
      try {
        await interaction.respond(searchRewardChoices(interaction.guildId, interaction.options.getFocused()));
      } catch (error) {
        console.error('Shop autocomplete error:', error);
        await interaction.respond([]);
      }
    } else if (interaction.commandName === 'mission-claim' && interaction.options.getFocused(true).name === 'mission') {
      try {
        await interaction.respond(searchMissionChoices(interaction.guildId, interaction.options.getFocused()));
      } catch (error) {
        console.error('Mission autocomplete error:', error);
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
          { name: 'XP', value: p.xp.toLocaleString(), inline: true },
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
        `**#${item.id} · ${item.name}** — **${item.cost_points.toLocaleString()} points**\\n${item.description}\\nStock: ${item.stock === null ? 'Unlimited' : item.stock}`
      );
      const embed = new EmbedBuilder().setColor(0xF97316).setTitle('🛍️ PlayHouse Rewards Shop')
        .setDescription(lines.join('\\n\\n').slice(0, 4000))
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
        .setDescription(lines.join('\\n').slice(0, 4000));
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (interaction.commandName === 'redemption-review') {
      if (!interaction.memberPermissions?.has('ManageGuild')) {
        return interaction.reply({ content: 'You need Manage Server permission to use this command.', ephemeral: true });
      }
      const result = reviewRedemption(
        interaction.guildId,
        interaction.options.getInteger('redemption_id', true),
        interaction.user.id,
        interaction.options.getBoolean('approve', true)
      );
      return interaction.reply({
        content: result.ok ? `✅ ${result.message}` : `⚠️ ${result.message}`,
        ephemeral: true
      });
    }

    if (interaction.commandName === 'daily') {
      const result = claimDaily(interaction.guildId, interaction.user.id, config.dailyRewardPoints);
      if (!result.ok) return interaction.reply({ content: `You already claimed today's reward. Balance: **${result.balance} points**.`, ephemeral: true });
      return interaction.reply({ content: `🎁 You claimed **${config.dailyRewardPoints} points**! New balance: **${result.balance} points**.` });
    }

    if (interaction.commandName === 'mission-create') {
      if (!interaction.memberPermissions?.has('ManageGuild')) return interaction.reply({ content: 'You need Manage Server permission to use this command.', ephemeral: true });
      const id = createMission(interaction.guildId, interaction.options.getString('title', true), interaction.options.getString('description', true), interaction.options.getInteger('points', true), interaction.user.id);
      return interaction.reply({ content: `✅ Mission **#${id}** created! Members can find it with /missions.`, ephemeral: true });
    }

    if (interaction.commandName === 'missions') {
      const rows = listMissions(interaction.guildId);
      if (!rows.length) return interaction.reply({ content: 'There are no open missions right now. Check back soon!', ephemeral: true });
      const lines = rows.map(m => `**${m.title}** — **${m.reward_points.toLocaleString()} points**\\n${m.description}`);
      const embed = new EmbedBuilder().setColor(0xF97316).setTitle('🎯 Open PlayHouse Missions')
        .setDescription(lines.join('\\n\\n').slice(0, 4000))
        .setFooter({ text: 'Use /mission-claim and select a mission from the dropdown.' });
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (interaction.commandName === 'mission-claim') {
      const result = claimMission(interaction.guildId, Number.parseInt(interaction.options.getString('mission', true), 10), interaction.user.id, interaction.options.getString('proof') || '');
      return interaction.reply({ content: result.ok ? `✅ ${result.message}` : `⚠️ ${result.message}`, ephemeral: true });
    }

    if (interaction.commandName === 'mission-pending') {
      if (!interaction.memberPermissions?.has('ManageGuild')) return interaction.reply({ content: 'You need Manage Server permission to use this command.', ephemeral: true });
      const rows = listPendingClaims(interaction.guildId);
      if (!rows.length) return interaction.reply({ content: 'There are no pending mission claims.', ephemeral: true });
      const lines = rows.map(r => `**Claim #${r.id}** · <@${r.user_id}> — ${r.title} (${r.reward_points.toLocaleString()} points)\\nProof: ${r.proof || 'Not provided'}`);
      const embed = new EmbedBuilder().setColor(0xF97316).setTitle('📋 Pending Mission Claims').setDescription(lines.join('\\n\\n').slice(0, 4000));
      return interaction.reply({ embeds: [embed] });
    }

    if (interaction.commandName === 'mission-review') {
      if (!interaction.memberPermissions?.has('ManageGuild')) return interaction.reply({ content: 'You need Manage Server permission to use this command.', ephemeral: true });
      const result = reviewMission(interaction.guildId, interaction.options.getInteger('claim_id', true), interaction.user.id, interaction.options.getBoolean('approve', true));
      return interaction.reply({ content: result.ok ? `✅ ${result.message}` : `⚠️ ${result.message}`, ephemeral: true });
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
