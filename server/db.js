const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

// ─── JSON File DB (local dev) ────────────────────────────────────────────────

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
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(getFilePath(collection), JSON.stringify(data, null, 2));
}

const jsonDb = {
  async findAll(collection) { return readAll(collection); },
  async findOne(collection, query) {
    const records = readAll(collection);
    return records.find(r => Object.keys(query).every(k => r[k] === query[k])) || null;
  },
  async findById(collection, id) {
    return readAll(collection).find(r => r._id === id) || null;
  },
  async findWhere(collection, query) {
    return readAll(collection).filter(r => Object.keys(query).every(k => r[k] === query[k]));
  },
  async create(collection, data) {
    const records = readAll(collection);
    const record = { _id: randomUUID(), ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    records.push(record);
    writeAll(collection, records);
    return record;
  },
  async update(collection, id, data) {
    const records = readAll(collection);
    const idx = records.findIndex(r => r._id === id);
    if (idx === -1) return null;
    records[idx] = { ...records[idx], ...data, updatedAt: new Date().toISOString() };
    writeAll(collection, records);
    return records[idx];
  },
  async remove(collection, id) {
    const records = readAll(collection);
    const idx = records.findIndex(r => r._id === id);
    if (idx === -1) return null;
    const [removed] = records.splice(idx, 1);
    writeAll(collection, records);
    return removed;
  }
};

// ─── MongoDB (production) ────────────────────────────────────────────────────

let mongoDb = null;

async function connectMongo() {
  const mongoose = require('mongoose');
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');

  const { randomUUID } = require('crypto');
  const schemaOptions = { strict: false, timestamps: true, _id: false };

  function makeModel(name) {
    if (mongoose.models[name]) return mongoose.models[name];
    const schema = new mongoose.Schema({ _id: { type: String, default: randomUUID } }, schemaOptions);
    return mongoose.model(name, schema);
  }

  mongoDb = {
    async findAll(collection) {
      return makeModel(collection).find({}).lean();
    },
    async findOne(collection, query) {
      return makeModel(collection).findOne(query).lean();
    },
    async findById(collection, id) {
      return makeModel(collection).findOne({ _id: id }).lean();
    },
    async findWhere(collection, query) {
      return makeModel(collection).find(query).lean();
    },
    async create(collection, data) {
      const doc = new (makeModel(collection))({ _id: randomUUID(), ...data });
      await doc.save();
      return doc.toObject();
    },
    async update(collection, id, data) {
      return makeModel(collection).findOneAndUpdate({ _id: id }, { $set: data }, { new: true }).lean();
    },
    async remove(collection, id) {
      return makeModel(collection).findOneAndDelete({ _id: id }).lean();
    }
  };
}

// ─── Export active DB ────────────────────────────────────────────────────────

const db = new Proxy({}, {
  get(_, method) {
    return (...args) => (mongoDb || jsonDb)[method](...args);
  }
});

module.exports = { db, connectMongo };
