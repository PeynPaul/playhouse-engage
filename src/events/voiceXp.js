import { Events } from 'discord.js';
import { db, ensureMember } from '../db/database.js';
import { config } from '../config.js';
import { getXpPolicy, calculateXpAward, hasPlayHouseServerTag } from '../services/xpPolicy.js';

function manilaDay() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
}

function awardVoiceXp(guild) {
  const channel = guild.channels.cache.get(config.voiceXpChannelId);
  if (!channel?.isVoiceBased()) return;

  // Require at least two human members in the target voice channel.
  const participants = [...channel.members.values()].filter(member =>
    !member.user.bot && !member.voice.selfDeaf && !member.voice.serverDeaf
  );
  if (participants.length < 2) return;

  const now = Math.floor(Date.now() / 1000);
  const today = manilaDay();
  const award = db.transaction(() => {
    for (const member of participants) {
      ensureMember(guild.id, member.id);
      const record = db.prepare(
        'SELECT last_voice_xp_at FROM members WHERE guild_id=? AND user_id=?'
      ).get(guild.id, member.id);
      if (now - record.last_voice_xp_at < config.voiceXpIntervalSeconds) continue;

      const daily = db.prepare(
        'SELECT xp_awarded FROM daily_xp WHERE guild_id=? AND user_id=? AND day=?'
      ).get(guild.id, member.id, today);
      const isServerTagHolder = hasPlayHouseServerTag(member.user, guild.id);
      const policy = getXpPolicy(isServerTagHolder);
      const remaining = Math.max(0, policy.dailyCap - (daily?.xp_awarded || 0));
      if (!remaining) continue;

      const roll = Math.floor(Math.random() * (config.xpMax - config.xpMin + 1)) + config.xpMin;
      const amount = calculateXpAward(roll, isServerTagHolder, remaining);
      db.prepare(
        'UPDATE members SET xp=xp+?, voice_xp=voice_xp+?, last_voice_xp_at=?, updated_at=CURRENT_TIMESTAMP WHERE guild_id=? AND user_id=?'
      ).run(amount, amount, now, guild.id, member.id);
      db.prepare(`INSERT INTO daily_xp (guild_id,user_id,day,xp_awarded) VALUES (?,?,?,?)
        ON CONFLICT(guild_id,user_id,day) DO UPDATE SET xp_awarded=xp_awarded+excluded.xp_awarded`
      ).run(guild.id, member.id, today, amount);
    }
  });
  award();
}

export function registerVoiceXp(client) {
  const tick = () => {
    const guild = client.guilds.cache.get(config.guildId);
    if (guild) awardVoiceXp(guild);
  };

  client.once(Events.ClientReady, () => {
    tick();
    const timer = setInterval(tick, config.voiceXpIntervalSeconds * 1000);
    timer.unref?.();
    console.log(`Voice XP enabled for channel ${config.voiceXpChannelId}`);
  });
}
