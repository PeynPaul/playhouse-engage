export function hasPlayHouseServerTag(user, guildId) {
  const primaryGuild = user?.primaryGuild;
  return Boolean(
    primaryGuild?.identityEnabled === true &&
    primaryGuild?.identityGuildId === guildId
  );
}

export function getXpPolicy(isServerTagHolder) {
  return isServerTagHolder
    ? { multiplier: 1.5, dailyCap: 650 }
    : { multiplier: 1, dailyCap: 500 };
}

export function calculateXpAward(baseXp, isServerTagHolder, remainingDailyXp) {
  const { multiplier } = getXpPolicy(isServerTagHolder);
  return Math.min(Math.round(baseXp * multiplier), Math.max(0, remainingDailyXp));
}
