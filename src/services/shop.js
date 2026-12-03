import { db, ensureMember } from '../db/database.js';

export function createReward(guildId,name,description,cost,stock,actorId) {
  if (!Number.isInteger(cost) || cost < 1 || cost > 1000000) throw new Error('Invalid point cost.');
  if (stock !== null && (!Number.isInteger(stock) || stock < 0)) throw new Error('Invalid stock.');
  return db.prepare(`INSERT INTO reward_items (guild_id,name,description,cost_points,stock,created_by)
    VALUES (?,?,?,?,?,?)`).run(guildId,name.slice(0,80),description.slice(0,500),cost,stock,actorId).lastInsertRowid;
}
export function listRewards(guildId) {
  return db.prepare(`SELECT * FROM reward_items WHERE guild_id=? AND active=1 ORDER BY id DESC LIMIT 20`).all(guildId);
}
export function redeemReward(guildId,itemId,userId) {
  ensureMember(guildId,userId);
  const item = db.prepare(`SELECT * FROM reward_items WHERE id=? AND guild_id=? AND active=1`).get(itemId,guildId);
  if (!item) return { ok:false, message:'Reward not found or inactive.' };
  const member = db.prepare(`SELECT points FROM members WHERE guild_id=? AND user_id=?`).get(guildId,userId);
  if (member.points < item.cost_points) return { ok:false, message:'Not enough points.' };
  if (item.stock !== null && item.stock < 1) return { ok:false, message:'This reward is out of stock.' };
  const tx = db.transaction(() => {
    db.prepare(`UPDATE members SET points=points-?,updated_at=CURRENT_TIMESTAMP WHERE guild_id=? AND user_id=?`)
      .run(item.cost_points,guildId,userId);
    if (item.stock !== null) db.prepare(`UPDATE reward_items SET stock=stock-1 WHERE id=?`).run(itemId);
    db.prepare(`INSERT INTO reward_redemptions (item_id,guild_id,user_id) VALUES (?,?,?)`).run(itemId,guildId,userId);
    db.prepare(`INSERT INTO point_ledger (guild_id,user_id,amount,reason,actor_id) VALUES (?,?,?,?,?)`)
      .run(guildId,userId,-item.cost_points,`Redeemed: ${item.name}`,'SYSTEM');
  });
  tx();
  return { ok:true, message:`Purchase request submitted for **${item.name}**. An admin will coordinate fulfillment.` };
}
export function listPendingRedemptions(guildId) {
  return db.prepare(`SELECT r.id,r.user_id,r.created_at,i.name,i.cost_points
    FROM reward_redemptions r JOIN reward_items i ON i.id=r.item_id
    WHERE r.guild_id=? AND r.status='pending' ORDER BY r.id ASC LIMIT 25`).all(guildId);
}
export function reviewRedemption(guildId, redemptionId, reviewerId, approve) {
  const row = db.prepare(`SELECT r.*,i.name,i.cost_points,i.stock FROM reward_redemptions r
    JOIN reward_items i ON i.id=r.item_id
    WHERE r.id=? AND r.guild_id=? AND r.status='pending'`).get(redemptionId,guildId);
  if (!row) return { ok:false, message:'Pending redemption not found.' };
  const tx = db.transaction(() => {
    db.prepare(`UPDATE reward_redemptions SET status=? WHERE id=?`)
      .run(approve ? 'approved' : 'rejected',redemptionId);
    if (!approve) {
      ensureMember(guildId,row.user_id);
      db.prepare(`UPDATE members SET points=points+?,updated_at=CURRENT_TIMESTAMP WHERE guild_id=? AND user_id=?`)
        .run(row.cost_points,guildId,row.user_id);
      db.prepare(`INSERT INTO point_ledger (guild_id,user_id,amount,reason,actor_id) VALUES (?,?,?,?,?)`)
        .run(guildId,row.user_id,row.cost_points,`Refund: ${row.name} redemption rejected`,reviewerId);
      if (row.stock !== null) db.prepare(`UPDATE reward_items SET stock=stock+1 WHERE id=?`).run(row.item_id);
    }
  });
  tx();
  return {
    ok: true,
    message: approve ? 'Redemption approved. The member can now claim the reward through the ticket system.' : 'Redemption rejected and points refunded.',
    redemption: { id: row.id, userId: row.user_id, rewardName: row.name, costPoints: row.cost_points }
  };
}

export function searchRewardChoices(guildId, query = '') {
  const rows = db.prepare(`SELECT id,name,cost_points,stock FROM reward_items
    WHERE guild_id=? AND active=1 AND (LOWER(name) LIKE LOWER(?) OR CAST(id AS TEXT)=?)
    ORDER BY id DESC LIMIT 25`).all(guildId, `%${query}%`, query);
  return rows.map(item => ({
    name: `#${item.id} · ${item.name} — ${item.cost_points.toLocaleString()} pts${item.stock === null ? '' : ` · Stock: ${item.stock}`}`.slice(0, 100),
    value: String(item.id)
  }));
}


export function searchPendingRedemptionChoices(guildId, query = '') {
  const rows = db.prepare(`SELECT r.id,r.user_id,i.name,i.cost_points
    FROM reward_redemptions r JOIN reward_items i ON i.id=r.item_id
    WHERE r.guild_id=? AND r.status='pending'
      AND (LOWER(i.name) LIKE LOWER(?) OR CAST(r.id AS TEXT)=? OR r.user_id LIKE ?)
    ORDER BY r.id ASC LIMIT 25`).all(guildId, `%${query}%`, query, `%${query}%`);
  return rows.map(row => ({
    name: `#${row.id} · ${row.name} — ${row.cost_points.toLocaleString()} pts · Member ${row.user_id.slice(-5)}`.slice(0, 100),
    value: String(row.id)
  }));
}
