import { EmbedBuilder } from 'discord.js';
import { config } from '../config.js';
import {
  createSocialCampaign, listSocialCampaigns, submitSocialClaim, getSocialLeaderboard
} from '../services/socialQuest.js';

function isAdmin(interaction) {
  return interaction.memberPermissions?.has('ManageGuild');
}

export async function handleSocialQuestCommand(interaction, client) {
  const name = interaction.commandName;
  const guildId = interaction.guildId;
  if (!name.startsWith('social-')) return false;

  if (['social-create'].includes(name) && !isAdmin(interaction)) {
    await interaction.reply({content:'You need Manage Server permission to use this command.',ephemeral:true});
    return true;
  }

  if (name === 'social-create') {
    const id = createSocialCampaign(guildId, {
      title: interaction.options.getString('title',true),
      postUrl: interaction.options.getString('post_url',true),
      likePoints: interaction.options.getInteger('like_points',true),
      repostPoints: interaction.options.getInteger('repost_points',true),
      commentPoints: interaction.options.getInteger('comment_points',true),
      bonusPoints: interaction.options.getInteger('bonus_points',true),
      endsAt: interaction.options.getString('deadline')
    }, interaction.user.id);
    const title = interaction.options.getString('title',true);
    const postUrl = interaction.options.getString('post_url',true);
    const likePoints = interaction.options.getInteger('like_points',true);
    const repostPoints = interaction.options.getInteger('repost_points',true);
    const commentPoints = interaction.options.getInteger('comment_points',true);
    const bonusPoints = interaction.options.getInteger('bonus_points',true);
    const deadline = interaction.options.getString('deadline');
    let announcementPosted = false;
    let announcementError = null;

    try {
      if (!config.announcementChannelId) throw new Error('Announcement channel ID is not configured.');
      const channel = await client.channels.fetch(config.announcementChannelId);
      if (!channel?.isTextBased() || typeof channel.send !== 'function') {
        throw new Error('Configured Engage to Earn channel is not a sendable text channel.');
      }
      const embed = new EmbedBuilder()
        .setColor(0xF97316)
        .setTitle(`📣 NEW PLAYHOUSE SOCIAL QUEST • #${id}`)
        .addFields({name:'🆔 CAMPAIGN ID',value:`**#${id}**`,inline:true})
        .setDescription([
          `**${title}**`,
          'Support PlayHouse on X and earn points!',
          '',
          `🔗 **[Open the X post](${postUrl})**`,
          '',
          '**Rewards**',
          `❤️ Like — **${likePoints} points**`,
          `🔁 Repost — **${repostPoints} points**`,
          `💬 Comment — **${commentPoints} points**`,
          `🏆 Complete all three — **+${bonusPoints} bonus points**`,
          '',
          `**How to join:** Complete your actions, then use \`/social-submit campaign_id:${id}\`.`,
          'Points are credited immediately based on your self-reported actions. One claim per member.',
          deadline ? `**Deadline:** ${deadline}` : '**Deadline:** No deadline'
        ].join('\\n'))
        .setFooter({text:`PlayHouse Engage • Social Quest #${id}`})
        .setTimestamp(new Date());
      await channel.send({embeds:[embed]});
      announcementPosted = true;
    } catch (error) {
      announcementError = error;
      console.error('Social Quest announcement failed:', error);
    }

    const reply = announcementPosted
      ? `✅ Social Quest **#${id}** created and announced in <#${config.announcementChannelId}>! Members can use /social-quests and /social-submit.`
      : `⚠️ Social Quest **#${id}** was created, but the announcement could not be posted. Check the bot's channel access and Send Messages / Embed Links permissions. ${announcementError?.message || ''}`;
    await interaction.reply({content:reply,ephemeral:!announcementPosted});
    return true;
  }

  if (name === 'social-quests') {
    const rows = listSocialCampaigns(guildId);
    if (!rows.length) {
      await interaction.reply({content:'There are no active Social Quest campaigns right now.',ephemeral:true});
      return true;
    }
    const embed = new EmbedBuilder().setColor(0xF97316).setTitle('🎯 PlayHouse Social Quests')
      .setDescription(rows.map(c => [
        `**#${c.id} — ${c.title}**`,
        c.post_url,
        `Like: ${c.like_points} · Repost: ${c.repost_points} · Comment: ${c.comment_points}`,
        `All three bonus: ${c.bonus_points}`,
        c.ends_at ? `Ends: ${c.ends_at}` : 'No deadline'
      ].join('\n')).join('\n\n').slice(0,4000))
      .setFooter({text:'Submit once per campaign. Points are credited immediately based on self-reported actions.'});
    await interaction.reply({embeds:[embed],ephemeral:true});
    return true;
  }

  if (name === 'social-submit') {
    const actions = [];
    if (interaction.options.getBoolean('liked',true)) actions.push('like');
    if (interaction.options.getBoolean('reposted',true)) actions.push('repost');
    if (interaction.options.getBoolean('commented',true)) actions.push('comment');
    const result = submitSocialClaim(guildId,
      interaction.options.getInteger('campaign_id',true), interaction.user.id,
      interaction.options.getString('x_username',true), actions,
      interaction.options.getString('proof_url',true));
    await interaction.reply({content:result.ok ? `🎉 ${result.message} Your new balance is shown in /profile.` : `⚠️ ${result.message}`,ephemeral:true});
    return true;
  }

  if (name === 'social-leaderboard') {
    const campaignId = interaction.options.getInteger('campaign_id',true);
    const rows = getSocialLeaderboard(guildId,campaignId,10);
    if (!rows.length) {
      await interaction.reply({content:'No Social Quest submissions for this campaign yet.',ephemeral:true});
      return true;
    }
    const lines = rows.map((r,i)=>`**${i+1}. <@${r.user_id}>** (@${r.x_username}) — ${r.points} points`);
    const embed = new EmbedBuilder().setColor(0xF97316).setTitle(`🏆 Social Quest Leaderboard #${campaignId}`).setDescription(lines.join('\n'));
    await interaction.reply({embeds:[embed]});
    return true;
  }
  return false;
}
