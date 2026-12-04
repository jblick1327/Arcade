// dashboard_controller.js - everything the admin dashboard draws: the database and site traffic
// Author: Reachnid Group
// Centennial College - Fall 2026

// GET /api/admin/dashboard (admins only) returns
// {
//   generatedAt,
//   database:   { name, dataSize, storageSize, indexSize,
//                 collections: [{ name, count, size, indexSize, indexes, fields: [{ name, type, ref, enum }] }] },
//   breakdowns: { usersByRole: { user, admin }, matchesByStatus: { waiting, active, done },
//                 playsByGame: [{ game, title, plays }] },
//   traffic:    { days: [{ day, views, visitors, signups, plays }],
//                 totals: { views, visitors, signups, plays }, byRole: { visitor, user, admin },
//                 topPages: [{ path, views }] }
// }
// Sizes are null when the database doesn't report them (some hosted tiers don't).

//=============================================================
//                          IMPORTS
//=============================================================

import mongoose from 'mongoose';
import User from '../models/user_model.js';
import Score from '../models/score_model.js';
import Match from '../models/match_model.js';
import Visit from '../models/visit_model.js';
import Message from '../models/message_model.js';
import { listGames } from '../utils/game_catalog.js';

//=============================================================
//                          SETTINGS
//=============================================================

// how many days the traffic charts cover, and how many pages "top pages" lists
const DAYS = 30;
const TOP_PAGES = 8;
const DAY_MS = 24 * 60 * 60 * 1000;

// the models whose fields the schema diagram shows
const MODELS = [User, Score, Match, Visit, Message];

// connect-mongo's session documents have no Mongoose model, so describe them here
const SESSION_FIELDS = [
  { name: '_id', type: 'String' },
  { name: 'expires', type: 'Date' },
  { name: 'session', type: 'String', ref: 'users' },
];

//=============================================================
//                          HELPERS
//=============================================================

// a Mongoose schema -> [{ name, type, ref, enum }] (never any values, only field names)
function describeFields(model) {
  const fields = [];
  model.schema.eachPath((name, type) => {
    if (name === '__v') return;
    const options = type.caster?.options || type.options || {};
    const refModel = options.ref && mongoose.models[options.ref];
    fields.push({
      name,
      type: type.instance === 'Array' ? `${type.caster?.instance || 'Mixed'}[]` : type.instance,
      ...(refModel ? { ref: refModel.collection.collectionName } : {}),
      ...(Array.isArray(options.enum) ? { enum: options.enum.filter((v) => v !== null) } : {}),
    });
  });
  return fields;
}

// storage numbers for one collection, or nulls when the database won't say
async function collectionStats(collection) {
  try {
    const [row] = await collection.aggregate([{ $collStats: { storageStats: {} } }]).toArray();
    const s = row?.storageStats || {};
    return {
      size: s.size ?? null,
      indexSize: s.totalIndexSize ?? null,
      indexes: s.nindexes ?? null,
    };
  } catch {
    return { size: null, indexSize: null, indexes: null };
  }
}

// [{ _id: '2026-12-01', n: 3 }] -> Map('2026-12-01' => 3)
const toMap = (rows, field = 'n') => new Map(rows.map((r) => [r._id, r[field]]));

// group documents by UTC day of `dateField`
const byDay = (dateField) => ({
  $group: {
    _id: { $dateToString: { format: '%Y-%m-%d', date: `$${dateField}` } },
    n: { $sum: 1 },
  },
});

//=============================================================
//                      REQUEST HANDLERS
//=============================================================

export const getDashboard = async (req, res) => {
  const db = mongoose.connection.db;

  // the first day on the charts, at UTC midnight
  const today = new Date(new Date().toISOString().slice(0, 10));
  const since = new Date(today.getTime() - (DAYS - 1) * DAY_MS);

  const [
    collectionList,
    dbStats,
    usersByRole,
    matchesByStatus,
    scorePlays,
    matchPlays,
    visitDays,
    visitTotals,
    visitRoles,
    topPages,
    signupDays,
    scoreDays,
    matchDays,
  ] = await Promise.all([
    db.listCollections({}, { nameOnly: true }).toArray(),
    db.stats().catch(() => ({})),
    User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
    Match.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Score.aggregate([{ $group: { _id: '$game', n: { $sum: 1 } } }]),
    Match.aggregate([{ $match: { status: 'done' } }, { $group: { _id: '$game', n: { $sum: 1 } } }]),
    Visit.aggregate([
      { $match: { at: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$at' } },
          n: { $sum: 1 },
          visitors: { $addToSet: '$visitor' },
        },
      },
      { $project: { n: 1, visitors: { $size: '$visitors' } } },
    ]),
    Visit.aggregate([
      { $match: { at: { $gte: since } } },
      { $group: { _id: null, views: { $sum: 1 }, visitors: { $addToSet: '$visitor' } } },
      { $project: { views: 1, visitors: { $size: '$visitors' } } },
    ]),
    Visit.aggregate([
      { $match: { at: { $gte: since } } },
      { $group: { _id: '$role', n: { $sum: 1 } } },
    ]),
    Visit.aggregate([
      { $match: { at: { $gte: since } } },
      { $group: { _id: '$path', n: { $sum: 1 } } },
      { $sort: { n: -1, _id: 1 } },
      { $limit: TOP_PAGES },
    ]),
    User.aggregate([{ $match: { createdAt: { $gte: since } } }, byDay('createdAt')]),
    Score.aggregate([{ $match: { createdAt: { $gte: since } } }, byDay('createdAt')]),
    Match.aggregate([
      { $match: { status: 'done', updatedAt: { $gte: since } } },
      byDay('updatedAt'),
    ]),
  ]);

  // --- database: every collection, its size and (for known ones) its fields ---
  const known = new Map(MODELS.map((m) => [m.collection.collectionName, describeFields(m)]));
  known.set('sessions', SESSION_FIELDS);
  const collections = await Promise.all(
    collectionList
      .map((c) => c.name)
      .filter((name) => !name.startsWith('system.'))
      .map(async (name) => {
        const collection = db.collection(name);
        const [count, stats] = await Promise.all([
          collection.estimatedDocumentCount(),
          collectionStats(collection),
        ]);
        return { name, count, ...stats, fields: known.get(name) || [] };
      }),
  );
  collections.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // --- breakdowns ---
  const roles = toMap(usersByRole);
  const statuses = toMap(matchesByStatus);
  const titles = new Map(listGames().map((g) => [g.slug, g.title]));
  const plays = new Map();
  for (const row of [...scorePlays, ...matchPlays])
    plays.set(row._id, (plays.get(row._id) || 0) + row.n);
  const playsByGame = [...plays]
    .map(([game, n]) => ({ game, title: titles.get(game) || game, plays: n }))
    .sort((a, b) => b.plays - a.plays || a.game.localeCompare(b.game));

  // --- traffic: one row per day, zeros included, oldest first ---
  const views = toMap(visitDays);
  const visitors = toMap(visitDays, 'visitors');
  const signups = toMap(signupDays);
  const scoresPerDay = toMap(scoreDays);
  const matchesPerDay = toMap(matchDays);
  const days = Array.from({ length: DAYS }, (_, i) => {
    const day = new Date(since.getTime() + i * DAY_MS).toISOString().slice(0, 10);
    return {
      day,
      views: views.get(day) || 0,
      visitors: visitors.get(day) || 0,
      signups: signups.get(day) || 0,
      plays: (scoresPerDay.get(day) || 0) + (matchesPerDay.get(day) || 0),
    };
  });
  const sum = (field) => days.reduce((total, d) => total + d[field], 0);
  const visitRole = toMap(visitRoles);

  res.json({
    generatedAt: new Date().toISOString(),
    database: {
      name: db.databaseName,
      dataSize: dbStats.dataSize ?? null,
      storageSize: dbStats.storageSize ?? null,
      indexSize: dbStats.indexSize ?? null,
      collections,
    },
    breakdowns: {
      usersByRole: { user: roles.get('user') || 0, admin: roles.get('admin') || 0 },
      matchesByStatus: {
        waiting: statuses.get('waiting') || 0,
        active: statuses.get('active') || 0,
        done: statuses.get('done') || 0,
      },
      playsByGame,
    },
    traffic: {
      days,
      totals: {
        views: visitTotals[0]?.views || 0,
        visitors: visitTotals[0]?.visitors || 0,
        signups: sum('signups'),
        plays: sum('plays'),
      },
      byRole: {
        visitor: visitRole.get('visitor') || 0,
        user: visitRole.get('user') || 0,
        admin: visitRole.get('admin') || 0,
      },
      topPages: topPages.map((p) => ({ path: p._id, views: p.n })),
    },
  });
};
