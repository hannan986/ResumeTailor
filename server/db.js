const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const dataDir = path.join(__dirname, 'data');

function getFilePath(collection) {
  return path.join(dataDir, `${collection}.json`);
}

function readAll(collection) {
  const file = getFilePath(collection);
  if (!fs.existsSync(file)) fs.writeFileSync(file, '[]');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeAll(collection, data) {
  fs.writeFileSync(getFilePath(collection), JSON.stringify(data, null, 2));
}

const db = {
  findAll(collection) {
    return readAll(collection);
  },

  findOne(collection, query) {
    const records = readAll(collection);
    return records.find(r => Object.keys(query).every(k => r[k] === query[k])) || null;
  },

  findById(collection, id) {
    return readAll(collection).find(r => r._id === id) || null;
  },

  findWhere(collection, query) {
    const records = readAll(collection);
    return records.filter(r => Object.keys(query).every(k => r[k] === query[k]));
  },

  create(collection, data) {
    const records = readAll(collection);
    const record = { _id: randomUUID(), ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    records.push(record);
    writeAll(collection, records);
    return record;
  },

  update(collection, id, data) {
    const records = readAll(collection);
    const idx = records.findIndex(r => r._id === id);
    if (idx === -1) return null;
    records[idx] = { ...records[idx], ...data, updatedAt: new Date().toISOString() };
    writeAll(collection, records);
    return records[idx];
  },

  remove(collection, id) {
    const records = readAll(collection);
    const idx = records.findIndex(r => r._id === id);
    if (idx === -1) return null;
    const removed = records.splice(idx, 1)[0];
    writeAll(collection, records);
    return removed;
  }
};

module.exports = db;
