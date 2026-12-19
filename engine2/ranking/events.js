'use strict';

/**
 * Interaction Events Logger (impressions, clicks, favorites)
 * Uses JSON fallback (events_store.json) and can optionally write to MySQL ranking_events.
 */

const fs = require('fs');
const path = require('path');

const ALLOWED_TYPES = new Set(['impression', 'click', 'favorite']);

class EventsStore {
  constructor(filePath = path.join(__dirname, '..', 'events_store.json')) {
    this.filePath = filePath;
    this.events = [];
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        this.events = Array.isArray(parsed.events) ? parsed.events : [];
      }
    } catch {
      this.events = [];
    }
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify({ events: this.events.slice(-5000) }, null, 2));
    } catch (err) {
      console.warn('Could not persist events_store.json:', err.message);
    }
  }

  record(event) {
    const type = String(event.event_type || '').toLowerCase();
    if (!ALLOWED_TYPES.has(type)) return null;
    const entry = {
      event_id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      event_type: type,
      place_id: String(event.place_id || '').trim(),
      user_id: event.user_id ? String(event.user_id) : null,
      query: String(event.query || '').trim().slice(0, 120),
      rank_position: Number.isFinite(Number(event.rank_position)) ? Number(event.rank_position) : null,
      score: Number.isFinite(Number(event.score)) ? Number(event.score) : null,
      created_at: new Date().toISOString()
    };
    if (!entry.place_id) return null;
    this.events.push(entry);
    this.save();
    return entry;
  }

  getClickCounts(userId = null) {
    const counts = {};
    for (const e of this.events) {
      if (e.event_type !== 'click') continue;
      if (userId && e.user_id !== String(userId)) continue;
      counts[e.place_id] = (counts[e.place_id] || 0) + 1;
    }
    return counts;
  }

  getAll() {
    return this.events.slice();
  }
}

module.exports = { EventsStore, ALLOWED_TYPES };
