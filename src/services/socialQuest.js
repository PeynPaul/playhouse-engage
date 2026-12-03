import { db, ensureMember } from '../db/database.js';

const ACTIONS = ['like', 'repost', 'comment'];

function normalizePostUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter a valid X post URL.'); }
  if (!['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'].includes(url.hostname.toLowerCase())
      || !/\/status\/\d+/.test(url.pathname)) {
    throw new Error('The campaign link must be an X post URL, such as https://x.com/username/status/123456789.');
  }
  return url.toString();
}

function normalizeCommentUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter a valid link to your X reply.'); }
  if (!['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'].includes(url.hostname.toLowerCase())
      || !/\\/status\\/\\d+/.test(url.pathname)) {
    throw new Error('Comment link must be a direct X post/reply URL, such as https://x.com/username/status/123456789.');
  }
  return url.toString();
}

function normalizeProofUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter a valid proof URL.'); }
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Proof must be an HTTP or HTTPS link.');
  return url.toString();
}

function normalizeUsername(value) {
  const username = String(value || '').trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9_]{1,15}$/.test(username)) throw new Error('Enter a valid X username (without spaces).');
  return username;
}

export function createSocialCampaign(guildId, input, actorId) {
  const postUrl = normalizePostUrl(input.postUrl);
  const rewards = {};
  for (const key of ['likePoints', 'repostPoints', 'commentPoints', 'bonusPoints']) {
    const value = input[key] ?? 0;
    if (!Number.isInteger(value) || value < 0 || value > 100000) throw new Error('Each reward must be a whole number from 0 to 100,000.');
    rewards[key] = value;
  }
  let endsAt = null;
  if (input.endsAt) {
    const date = new Date(input.endsAt);
    if (Number.isNaN(date.getTime())) throw new Error('Deadline must be a valid date/time, preferably ISO format.');
    if (date.getTime() <= Date.now()) throw new Error('Campaign deadline must be in the future.');
    endsAt = date.toISOString();
  }
  const result = db.prepare(`
    INSERT INTO social_campaigns
      (guild_id,title,post_url,like_points,repost_points,comment_points,bonus_points,ends_at,created_by)
    VALUES (?,?,?,?,?,?,?,?,?)
  `).run(guildId,'',postUrl,rewards.likePoints,rewards.repostPoints,rewards.commentPoints,rewards.bonusPoints,endsAt,actorId);
  const campaignId = Number(result.lastInsertRowid);
  const title = `PlayHouse Engage Quest - ${String(campaignId).padStart(3, '0')}`;
  db.prepare('UPDATE social_campaigns SET title=? WHERE id=?').run(title, campaignId);
  return campaignId;
}

export function listSocialCampaigns(guildId, includeEnded = false) {
  const rows = db.prepare(`
    SELECT * FROM social_campaigns WHERE guild_id=? AND active=1 ORDER BY id DESC LIMIT 25
  `).all(guildId);
  const now = Date.now();
  return rows.filter(row => includeEnded || !row.ends_at || new Date(row.ends_at).getTime() > now);
}

export function submitSocialClaim(guildId, campaignId, userId, xUsername, actions, proofUrl, commentUrl = null) {
  const campaign = db.prepare(`SELECT * FROM social_campaigns WHERE id=? AND guild_id=? AND active=1`).get(campaignId,guildId);
  if (!campaign) return { ok:false, message:'Campaign not found or inactive.' };
  if (campaign.ends_at && new Date(campaign.ends_at).getTime() <= Date.now()) return { ok:false, message:'This campaign has ended.' };
  const username = normalizeUsername(xUsername);
  const proof = normalizeProofUrl(proofUrl);
  const selected = [...new Set(actions || [])].filter(action => ACTIONS.includes(action));
  if (!selected.length) throw new Error('Select at least one action: like, repost or comment.');
  const normalizedCommentUrl = selected.includes('comment') ? normalizeCommentUrl(commentUrl) : (commentUrl ? normalizeCommentUrl(commentUrl) : null);

  // Trust-based mode: award immediately from the member's self-reported actions.
  // No X API, scraping, or independent verification is performed.
  const rewardMap = { like:campaign.like_points, repost:campaign.repost_points, comment:campaign.comment_points };
  const actionPoints = selected.reduce((sum, action) => sum + (rewardMap[action] || 0), 0);
  const bonusPoints = ACTIONS.every(action => selected.includes(action)) ? campaign.bonus_points : 0;
  const totalPoints = actionPoints + bonusPoints;

  try {
    const tx = db.transaction(() => {
      ensureMember(guildId,userId);
      const result = db.prepare(`
        INSERT INTO social_claims
          (campaign_id,guild_id,user_id,x_username,actions,proof_url,comment_url,status,awarded_points,reviewed_by,reviewed_at)
        VALUES (?,?,?,?,?,?,?,'approved',?,?,CURRENT_TIMESTAMP)
      `).run(campaignId,guildId,userId,username,JSON.stringify(selected),proof,normalizedCommentUrl,totalPoints,userId);
      if (totalPoints > 0) {
        db.prepare(`UPDATE members SET points=points+?,updated_at=CURRENT_TIMESTAMP WHERE guild_id=? AND user_id=?`)
          .run(totalPoints,guildId,userId);
        db.prepare(`INSERT INTO point_ledger (guild_id,user_id,amount,reason,actor_id) VALUES (?,?,?,?,?)`)
          .run(guildId,userId,totalPoints,`Social Quest #${campaignId}: ${campaign.title} (self-reported)`,userId);
      }
      return Number(result.lastInsertRowid);
    });
    const claimId = tx();
    return { ok:true, claimId, points:totalPoints, message:`Submission accepted. ${totalPoints} points credited immediately.` };
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) return { ok:false, message:'You have already claimed this campaign. Each member can earn once.' };
    throw error;
  }
}
export function listPendingSocialClaims(guildId) {
  return db.prepare(`
    SELECT c.id,c.user_id,c.x_username,c.actions,c.proof_url,c.created_at,
           s.title AS campaign_title,s.id AS campaign_id
    FROM social_claims c JOIN social_campaigns s ON s.id=c.campaign_id
    WHERE c.guild_id=? AND c.status='pending' ORDER BY c.id ASC LIMIT 25
  `).all(guildId).map(row => ({ ...row, actions: JSON.parse(row.actions) }));
}

export function reviewSocialClaim(guildId, claimId, reviewerId, approve) {
  const claim = db.prepare(`
    SELECT c.*,s.title,s.like_points,s.repost_points,s.comment_points,s.bonus_points
    FROM social_claims c JOIN social_campaigns s ON s.id=c.campaign_id
    WHERE c.id=? AND c.guild_id=? AND c.status='pending'
  `).get(claimId,guildId);
  if (!claim) return { ok:false, message:'Pending Social Quest claim not found. It may already have been reviewed.' };

  const actions = JSON.parse(claim.actions);
  const rewardMap = { like:claim.like_points, repost:claim.repost_points, comment:claim.comment_points };
  const actionPoints = actions.reduce((sum, action) => sum + (rewardMap[action] || 0), 0);
  const hasAllActions = ACTIONS.every(action => actions.includes(action));
  const totalPoints = approve ? actionPoints + (hasAllActions ? claim.bonus_points : 0) : 0;

  const tx = db.transaction(() => {
    const updated = db.prepare(`
      UPDATE social_claims SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,awarded_points=?
      WHERE id=? AND guild_id=? AND status='pending'
    `).run(approve ? 'approved' : 'rejected',reviewerId,totalPoints,claimId,guildId);
    if (updated.changes !== 1) throw new Error('This claim was already reviewed.');
    if (approve && totalPoints > 0) {
      ensureMember(guildId,claim.user_id);
      db.prepare(`UPDATE members SET points=points+?,updated_at=CURRENT_TIMESTAMP WHERE guild_id=? AND user_id=?`)
        .run(totalPoints,guildId,claim.user_id);
      db.prepare(`INSERT INTO point_ledger (guild_id,user_id,amount,reason,actor_id) VALUES (?,?,?,?,?)`)
        .run(guildId,claim.user_id,totalPoints,`Social Quest #${claim.campaign_id}: ${claim.title}`,reviewerId);
    }
  });
  tx();
  return { ok:true, points:totalPoints, message: approve ? `Claim approved. ${totalPoints} points awarded.` : 'Claim rejected. No points awarded.' };
}

export function getSocialLeaderboard(guildId, campaignId, limit = 10) {
  return db.prepare(`
    SELECT c.user_id, c.x_username, SUM(c.awarded_points) AS points, COUNT(*) AS approved_claims
    FROM social_claims c
    JOIN social_campaigns s ON s.id=c.campaign_id
    WHERE c.guild_id=? AND c.campaign_id=? AND c.status='approved'
    GROUP BY c.user_id,c.x_username
    ORDER BY points DESC, approved_claims DESC LIMIT ?
  `).all(guildId,campaignId,limit);
}


export function searchSocialCampaignChoices(guildId, query = '') {
  const rows = listSocialCampaigns(guildId).filter(campaign =>
    campaign.title.toLowerCase().includes(String(query || '').toLowerCase())
  );
  return rows.slice(0, 25).map(campaign => ({
    name: campaign.title.slice(0, 100),
    value: String(campaign.id)
  }));
}


export function getSocialSubmissions(guildId, campaignId, limit = 10) {
  return db.prepare(`
    SELECT c.id,c.user_id,c.x_username,c.actions,c.proof_url,c.comment_url,c.status,
           c.awarded_points,c.created_at,s.title AS campaign_title
    FROM social_claims c
    JOIN social_campaigns s ON s.id=c.campaign_id
    WHERE c.guild_id=? AND c.campaign_id=?
    ORDER BY c.id DESC LIMIT ?
  `).all(guildId, campaignId, limit).map(row => ({
    ...row,
    actions: JSON.parse(row.actions)
  }));
}
