// stats_controller.js - personal and site-wide gameplay statistics
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import mongoose from 'mongoose';
import User from '../models/user_model.js';
import Score from '../models/score_model.js';
import Match from '../models/match_model.js';
import { listGames } from '../utils/game_catalog.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

//=============================================================
//                      REQUEST HANDLERS
//=============================================================

// A recorded play is a score submission or a completed online match.
// Local play without a score submission is not tracked.
export const getMyStats = async (req, res) => {
  // Mongoose does not cast ObjectIds inside an aggregation pipeline.
  const user = new mongoose.Types.ObjectId(req.userId);
  const [scores, matches] = await Promise.all([
    Score.aggregate([
      { $match: { user } },
      {
        $group: {
          _id: '$game',
          plays: { $sum: 1 },
          highest: { $max: '$score' },
          lowest: { $min: '$score' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Match.aggregate([
      { $match: { players: user, status: 'done' } },
      {
        $project: {
          game: 1,
          won: { $eq: ['$winner', { $indexOfArray: ['$players', user] }] },
          draw: { $eq: [{ $ifNull: ['$winner', null] }, null] },
          validWinner: {
            $and: [
              { $in: ['$winner', [0, 1, 2, 3]] },
              { $lt: ['$winner', { $size: '$players' }] },
            ],
          },
        },
      },
      {
        $group: {
          _id: '$game',
          plays: { $sum: 1 },
          wins: { $sum: { $cond: [{ $and: ['$validWinner', '$won'] }, 1, 0] } },
          losses: {
            $sum: { $cond: [{ $and: ['$validWinner', { $not: ['$won'] }] }, 1, 0] },
          },
          draws: { $sum: { $cond: ['$draw', 1, 0] } },
        },
      },
    ]),
  ]);

  const catalogue = new Map(listGames().map((game) => [game.slug, game]));
  const bestScores = scores.map((row) => {
    const order = catalogue.get(row._id)?.scoreOrder;
    // If a game has been removed, its scoring direction is no longer known.
    return {
      game: row._id,
      score: order === 'asc' ? row.lowest : order === 'desc' ? row.highest : null,
    };
  });
  const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);

  res.json({
    gamesPlayed: sum(scores, 'plays') + sum(matches, 'plays'),
    uniqueGamesPlayed: new Set([...scores, ...matches].map((row) => row._id)).size,
    bestScores,
    matchWins: sum(matches, 'wins'),
    matchLosses: sum(matches, 'losses'),
    matchDraws: sum(matches, 'draws'),
  });
};

// Admin counts include all stored scores and matches, even unfinished matches.
// Popularity counts each score and completed match once across the whole site.
export const getSiteStats = async (req, res) => {
  const since = new Date(Date.now() - WEEK_MS);
  const [users, scores, matches, newUsers, scorePlays, matchPlays] = await Promise.all([
    User.countDocuments(),
    Score.countDocuments(),
    Match.countDocuments(),
    User.countDocuments({ createdAt: { $gte: since } }),
    Score.aggregate([{ $group: { _id: '$game', plays: { $sum: 1 } } }]),
    Match.aggregate([
      { $match: { status: 'done' } },
      { $group: { _id: '$game', plays: { $sum: 1 } } },
    ]),
  ]);

  const totals = new Map();
  for (const row of [...scorePlays, ...matchPlays]) {
    totals.set(row._id, (totals.get(row._id) || 0) + row.plays);
  }
  // Resolve ties by slug so the response does not depend on aggregation order.
  const ranked = [...totals].sort(([a, ac], [b, bc]) => bc - ac || (a < b ? -1 : a > b ? 1 : 0));
  const mostPlayedGame = ranked.length ? { game: ranked[0][0], plays: ranked[0][1] } : null;

  res.json({ users, scores, matches, newUsers, mostPlayedGame });
};
