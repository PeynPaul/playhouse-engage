import 'dotenv/config';

const required = ['DISCORD_TOKEN', 'DISCORD_CLIENT_ID', 'DISCORD_GUILD_ID'];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing ${key}. Copy .env.example to .env and fill it in.`);
}

export const config = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.DISCORD_CLIENT_ID,
  guildId: process.env.DISCORD_GUILD_ID,
  announcementChannelId: process.env.ANNOUNCEMENT_CHANNEL_ID || '1577992089071919204',
  redemptionAnnouncementChannelId: process.env.REDEMPTION_ANNOUNCEMENT_CHANNEL_ID || '1578019467051540531',
  generalChatChannelId: process.env.GENERAL_CHAT_CHANNEL_ID || '1562288434603622532',
  voiceXpChannelId: process.env.VOICE_XP_CHANNEL_ID || '1562288434603622533',
  voiceXpIntervalSeconds: 300,
  xpMin: Number(process.env.XP_MIN || 10),
  xpMax: Number(process.env.XP_MAX || 18),
  xpCooldownSeconds: Number(process.env.XP_COOLDOWN_SECONDS || 60),
  regularDailyXpCap: Number(process.env.REGULAR_DAILY_XP_CAP || 500),
  serverTagDailyXpCap: Number(process.env.SERVER_TAG_DAILY_XP_CAP || 650),
  serverTagXpMultiplier: 1.5,
  dailyRewardPoints: Number(process.env.DAILY_REWARD_POINTS || 25)
};
