import 'dotenv/config';
const required=['DISCORD_TOKEN','DISCORD_CLIENT_ID','DISCORD_GUILD_ID'];
for (const key of required) if (!process.env[key]) throw new Error(`Missing ${key}. Set it in Railway Variables.`);
export const config={token:process.env.DISCORD_TOKEN,clientId:process.env.DISCORD_CLIENT_ID,guildId:process.env.DISCORD_GUILD_ID,chatXp:5,chatCooldownSeconds:120,reactionXp:15,voiceXp:10,voiceXpIntervalSeconds:300};
