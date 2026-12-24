const mongoose = require('mongoose');
const { Schema } = mongoose;

const userSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  name: { type: String, required: true },
  role: { type: String, enum: ['fan', 'admin'], default: 'fan', required: true }
}, { timestamps: true });

const ballSchema = new Schema({
  matchId: { type: String, required: true, index: true }, seq: { type: Number, required: true }, scriptIndex: Number,
  loop: { type: Number, required: true }, innings: Number, over: Number, ball: Number,
  battingTeam: String, bowlingTeam: String, batter: String, nonStriker: String, bowler: String,
  runs: Number, batRuns: Number, extras: Number, extraType: String, wicket: Boolean,
  wicketType: String, dismissed: String, legal: Boolean, commentary: String,
  createdAt: { type: Date, default: Date.now }
});
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, loop: 1, seq: 1 }); // The current match, without scanning older ones.

const stateSchema = new Schema({
  summary: Object, scriptVersion: Number, // Latest innings summary.
  matchId: { type: String, unique: true, required: true }, seq: { type: Number, default: 0 },
  position: { type: Number, default: 0 }, loop: { type: Number, default: 1 },
  innings: { type: Number, default: 1 }, over: { type: Number, default: 0 },
  ballInOver: { type: Number, default: 0 }, predictionChecks: { type: Number, default: 0 }, started: { type: Boolean, default: false }
}, { timestamps: true });

const predictionSchema = new Schema({
  matchId: String, userId: { type: Schema.Types.ObjectId, ref: 'User' }, innings: Number,
  over: Number, loop: Number, bucket: { type: String, enum: ['0-5', '6-10', '11+'] },
  points: { type: Number, default: 0 }, settled: { type: Boolean, default: false }
}, { timestamps: true });
predictionSchema.index({ matchId: 1, userId: 1, innings: 1, over: 1, loop: 1 }, { unique: true });

const chatSchema = new Schema({ matchId: String, userId: { type: Schema.Types.ObjectId, ref: 'User' },
  name: String, text: String, createdAt: { type: Date, default: Date.now } });
chatSchema.index({ matchId: 1, createdAt: -1 });
const commentarySchema = new Schema({ matchId: String, scriptIndex: Number, text: String }, { timestamps: true });
commentarySchema.index({ matchId: 1, scriptIndex: 1 }, { unique: true });
const aiUsageSchema = new Schema({ key: { type: String, unique: true }, count: { type: Number, default: 0 }, expiresAt: Date });
aiUsageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const pushKeySchema = new mongoose.Schema({ name: { type: String, unique: true }, publicKey: String, privateKey: String });
const pushSubscriptionSchema = new mongoose.Schema({ endpoint: { type: String, unique: true }, keys: Object }, { timestamps: true });

module.exports = {
  User: mongoose.model('User', userSchema), Ball: mongoose.model('Ball', ballSchema),
  MatchState: mongoose.model('MatchState', stateSchema), Prediction: mongoose.model('Prediction', predictionSchema),
  Chat: mongoose.model('Chat', chatSchema), Commentary: mongoose.model('Commentary', commentarySchema),
  AiUsage: mongoose.model('AiUsage', aiUsageSchema),
  PushKey: mongoose.model('PushKey', pushKeySchema), PushSubscription: mongoose.model('PushSubscription', pushSubscriptionSchema)
};
