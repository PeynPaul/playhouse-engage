import { EmbedBuilder } from 'discord.js';
import { config } from '../config.js';
import {
  createSocialCampaign, listSocialCampaigns, submitSocialClaim, getSocialLeaderboard, getSocialSubmissions
} from '../services/socialQuest.js';

function isAdmin(interaction) {
  return interaction.memberPermissions?.has('ManageGuild');
}

export async function handleSocialQuestCommand(interaction, client) {
  const name = interaction.commandName;
  const guildId = interaction.guildId;
  if (!name.startsWith('social-')) return false;

  if (['social-create', 'social-submissions'].includes(name) && !isAdmin(interaction)) {
    await interaction.reply({content:'You need Manage Server permission to use this command.',ephemeral:true});
    return true;
  }

  if (name === 'social-create') {
    await interaction.deferReply({ ephemeral: true });
    const postUrl = interaction.options.getString('post_url',true);
    const deadline = interaction.options.getString('deadline',true);
    const deadlineHours = Number.parseInt(deadline,10);
    if (![24,48,72].includes(deadlineHours) || !deadline.endsWith('h')) {
      throw new Error('Choose a campaign deadline of 24h, 48h, or 72h.');
    }
    const endsAt = new Date(Date.now() + deadlineHours * 60 * 60 * 1000);
    const likePoints = 5;
    const repostPoints = 10;
    const commentPoints = 10;
    const bonusPoints = 25;
    const id = createSocialCampaign(guildId, {
      postUrl,
      likePoints,
      repostPoints,
      commentPoints,
      bonusPoints,
      endsAt: endsAt.toISOString()
    }, interaction.user.id);
    const title = `PlayHouse Engage Quest - ${String(id).padStart(3, '0')}`;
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
        .setTitle('📣 NEW PLAYHOUSE SOCIAL QUEST')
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
          `**How to join:** Complete your actions, then use \`/social-submit\` and select this campaign from the dropdown.`,
          'Points are credited immediately based on your self-reported actions. One claim per member.',
          `**Deadline:** ${endsAt.toLocaleString('en-PH', { timeZone: config.timeZone || 'Asia/Manila' })} (in ${deadline})`
        ].join('\n'))
        .setFooter({text:'PlayHouse Engage • Social Quest'})
        .setTimestamp(new Date());
      await channel.send({embeds:[embed]});
      announcementPosted = true;
    } catch (error) {
      announcementError = error;
      console.error('Social Quest announcement failed:', error);
    }

    const reply = announcementPosted
      ? `✅ Social Quest created and announced in <#${config.announcementChannelId}>! Members can use /social-quests and /social-submit.`
      : `⚠️ Social Quest was created, but the announcement could not be posted. Check the bot's channel access and Send Messages / Embed Links permissions. ${announcementError?.message || ''}`;
    await interaction.editReply({content:reply});
    return true;
  }

  if (name === 'social-quests') {
    // Acknowledge immediately so Discord does not time out while the database is queried.
    await interaction.deferReply({ ephemeral: true });
    const rows = listSocialCampaigns(guildId);
    if (!rows.length) {
      await interaction.editReply({content:'There are no active Social Quest campaigns right now.'});
      return true;
    }
    const embed = new EmbedBuilder().setColor(0xF97316).setTitle('🎯 PlayHouse Social Quests')
      .setDescription(rows.map(c => [
        `**${c.title}**`,
        `[Open X post](${c.post_url})`,
        `Like: ${c.like_points} · Repost: ${c.repost_points} · Comment: ${c.comment_points}`,
        `All three bonus: ${c.bonus_points}`,
        c.ends_at ? `Ends: ${new Date(c.ends_at).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}` : 'No deadline'
      ].join('\n')).join('\n\n').slice(0,4000))
      .setFooter({text:'Submit once per campaign. Points are credited immediately based on self-reported actions.'});
    await interaction.editReply({embeds:[embed]});
    return true;
  }

  if (name === 'social-submit') {
    const actions = [];
    if (interaction.options.getBoolean('liked',true)) actions.push('like');
    if (interaction.options.getBoolean('reposted',true)) actions.push('repost');
    if (interaction.options.getBoolean('commented',true)) actions.push('comment');
    const proof = interaction.options.getAttachment('proof', true);
    if (!proof.contentType?.startsWith('image/')) {
      await interaction.reply({ content: 'Please upload an image screenshot (PNG, JPG, or WEBP).', ephemeral: true });
      return true;
    }
    const commentUrl = interaction.options.getString('comment_url');
    if (actions.includes('comment') && !commentUrl) {
      await interaction.reply({ content: 'Because you selected Comment, please provide the direct link to your X reply in the comment_url field.', ephemeral: true });
      return true;
    }
    const result = submitSocialClaim(guildId,
      Number.parseInt(interaction.options.getString('campaign',true),10), interaction.user.id,
      interaction.options.getString('x_username',true), actions, proof.url, commentUrl);
    await interaction.reply({content:result.ok ? `🎉 ${result.message} Your new balance is shown in /profile.` : `⚠️ ${result.message}`,ephemeral:true});
    return true;
  }

  if (name === 'social-submissions') {
    const campaignId = Number.parseInt(interaction.options.getString('campaign',true),10);
    const submissions = getSocialSubmissions(guildId, campaignId, 10);
    if (!submissions.length) {
      await interaction.reply({ content: 'No screenshot submissions found for this campaign yet.', ephemeral: true });
      return true;
    }
    const embeds = submissions.slice(0, 10).map(row => new EmbedBuilder()
      .setColor(0xF97316)
      .setTitle(`Social Quest Submission · ${row.campaign_title}`)
      .setDescription([`**Member:** <@${row.user_id}> (@${row.x_username})`,`**Actions:** ${row.actions.join(', ')}`,`**Points awarded:** ${row.awarded_points}`,`**Submitted:** ${row.created_at}`,row.comment_url ? `**Comment:** [View X reply](${row.comment_url})` : '**Comment:** Not provided (no comment action selected)'].join('\n'))
      .setImage(row.proof_url));
    await interaction.reply({ content: `Showing ${submissions.length} latest screenshot submission(s).`, embeds, ephemeral: true });
    return true;
  }

  if (name === 'social-leaderboard') {
    const campaignId = Number.parseInt(interaction.options.getString('campaign',true),10);
    const rows = getSocialLeaderboard(guildId,campaignId,10);
    if (!rows.length) {
      await interaction.reply({content:'No Social Quest submissions for this campaign yet.',ephemeral:true});
      return true;
    }
    const lines = rows.map((r,i)=>`**${i+1}. <@${r.user_id}>** (@${r.x_username}) — ${r.points} points`);
    const embed = new EmbedBuilder().setColor(0xF97316).setTitle('🏆 Social Quest Leaderboard').setDescription(lines.join('\n'));
    await interaction.reply({embeds:[embed]});
    return true;
  }
  return false;
}
