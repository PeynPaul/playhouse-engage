import { db, ensureMember } from '../db/database.js';
import { awardPoints } from './economy.js';

export function createMission(guildId, title, description, rewardPoints, actorId) {
  if (!Number.isInteger(rewardPoints) || rewardPoints < 0 || rewardPoints > 100000) throw new Error('Invalid reward.');
  return db.prepare(`INSERT INTO missions (guild_id,title,description,reward_points,created_by)
    VALUES (?,?,?,?,?)`).run(guildId, title.slice(0,80), description.slice(0,500), rewardPoints, actorId).lastInsertRowid;
}
export function listMissions(guildId) {
  return db.prepare(`SELECT * FROM missions WHERE guild_id=? AND active=1 ORDER BY id DESC LIMIT 20`).all(guildId);
}
export function claimMission(guildId, missionId, userId, proof='') {
  const mission = db.prepare(`SELECT * FROM missions WHERE id=? AND guild_id=? AND active=1`).get(missionId,guildId);
  if (!mission) return { ok:false, message:'Mission not found or inactive.' };
  try {
    db.prepare(`INSERT INTO mission_claims (mission_id,guild_id,user_id,proof) VALUES (?,?,?,?)`)
      .run(missionId,guildId,userId,proof.slice(0,1000));
    return { ok:true, message:'Your mission claim was submitted for review.' };
  } catch {
    return { ok:false, message:'You have already submitted this mission.' };
  }
}
export function reviewMission(guildId, claimId, reviewerId, approve) {
  const claim = db.prepare(`SELECT c.*,m.reward_points,m.title FROM mission_claims c
    JOIN missions m ON m.id=c.mission_id WHERE c.id=? AND c.guild_id=? AND c.status='pending'`).get(claimId,guildId);
  if (!claim) return { ok:false, message:'Pending claim not found.' };
  const tx = db.transaction(() => {
    db.prepare(`UPDATE mission_claims SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(approve ? 'approved' : 'rejected',reviewerId,claimId);
    if (approve && claim.reward_points > 0) {
      ensureMember(guildId,claim.user_id);
      db.prepare(`UPDATE members SET points=points+?,updated_at=CURRENT_TIMESTAMP WHERE guild_id=? AND user_id=?`)
        .run(claim.reward_points,guildId,claim.user_id);
      db.prepare(`INSERT INTO point_ledger (guild_id,user_id,amount,reason,actor_id) VALUES (?,?,?,?,?)`)
        .run(guildId,claim.user_id,claim.reward_points,`Mission: ${claim.title}`,reviewerId);
    }
  });
  tx();
  return { ok:true, message: approve ? 'Claim approved and points awarded.' : 'Claim rejected.' };
}

export function listPendingClaims(guildId) {
  return db.prepare(`SELECT c.id,c.user_id,c.proof,m.title,m.reward_points FROM mission_claims c
    JOIN missions m ON m.id=c.mission_id WHERE c.guild_id=? AND c.status='pending' ORDER BY c.created_at ASC LIMIT 20`).all(guildId);
}

export function listPendingMissionClaims(guildId) {
  return db.prepare(`SELECT c.id,c.user_id,c.proof,c.created_at,m.title,m.reward_points
    FROM mission_claims c JOIN missions m ON m.id=c.mission_id
    WHERE c.guild_id=? AND c.status='pending' ORDER BY c.id ASC LIMIT 25`).all(guildId);
}

export function searchMissionChoices(guildId, query = '') {
  const rows = db.prepare(`SELECT id,title,reward_points FROM missions
    WHERE guild_id=? AND active=1 AND (LOWER(title) LIKE LOWER(?) OR CAST(id AS TEXT)=?)
    ORDER BY id DESC LIMIT 25`).all(guildId, `%${query}%`, query);
  return rows.map(mission => ({
    name: `#${mission.id} · ${mission.title} — ${mission.reward_points.toLocaleString()} points`.slice(0, 100),
    value: String(mission.id)
  }));
}
