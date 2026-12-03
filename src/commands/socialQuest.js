import { EmbedBuilder } from 'discord.js';
import {
  createSocialCampaign, listSocialCampaigns, submitSocialClaim,
  listPendingSocialClaims, reviewSocialClaim, getSocialLeaderboard
} from '../services/socialQuest.js';

function isAdmin(interaction) {
  return interaction.memberPermissions?.has('ManageGuild');
}

export async function handleSocialQuestCommand(interaction, client) {
  const name = interaction.commandName;
  const guildId = interaction.guildId;
  if (!name.startsWith('social-')) return false;

  if (['social-create','social-pending','social-review'].includes(name) && !isAdmin(interaction)) {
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
    await interaction.reply({content:`✅ Social Quest **#${id}** created! Members can view it with /social-quests and submit with /social-submit.`});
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
      .setFooter({text:'Submit once per campaign with /social-submit. Admins verify proof manually.'});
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
    await interaction.reply({content:result.ok ? `✅ Submission **#${result.claimId}** received. It is pending staff review.` : `⚠️ ${result.message}`,ephemeral:true});
    return true;
  }

  if (name === 'social-pending') {
    const rows = listPendingSocialClaims(guildId);
    if (!rows.length) {
      await interaction.reply({content:'No pending Social Quest submissions.',ephemeral:true});
      return true;
    }
    const text = rows.map(c => `**#${c.id} — ${c.campaign_title}**\nMember: <@${c.user_id}> · X: @${c.x_username}\nActions: ${c.actions.join(', ')}\nProof: ${c.proof_url}\nReview: /social-review claim_id:${c.id} approve:true/false`).join('\n\n');
    await interaction.reply({content:text.slice(0,1900),ephemeral:true});
    return true;
  }

  if (name === 'social-review') {
    const result = reviewSocialClaim(guildId,
      interaction.options.getInteger('claim_id',true), interaction.user.id,
      interaction.options.getBoolean('approve',true));
    await interaction.reply({content:result.ok ? `✅ ${result.message}` : `⚠️ ${result.message}`,ephemeral:true});
    if (result.ok) {
      // Notify the member without blocking the review if DMs are closed.
      try {
        const claim = await client.users.fetch(interaction.options.getInteger('claim_id',true));
      } catch {}
    }
    return true;
  }

  if (name === 'social-leaderboard') {
    const campaignId = interaction.options.getInteger('campaign_id',true);
    const rows = getSocialLeaderboard(guildId,campaignId,10);
    if (!rows.length) {
      await interaction.reply({content:'No approved submissions for this campaign yet.',ephemeral:true});
      return true;
    }
    const lines = rows.map((r,i)=>`**${i+1}. <@${r.user_id}>** (@${r.x_username}) — ${r.points} points`);
    const embed = new EmbedBuilder().setColor(0xF97316).setTitle(`🏆 Social Quest Leaderboard #${campaignId}`).setDescription(lines.join('\n'));
    await interaction.reply({embeds:[embed]});
    return true;
  }
  return false;
}
