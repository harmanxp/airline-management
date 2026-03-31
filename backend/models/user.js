const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'pilot', 'crew', 'passenger'], default: 'passenger' },
  blocked: { type: Boolean, default: false },
  createdAt: { type: Date, default: () => new Date() },
}, {
  toJSON: {
    transform(doc, ret) {
      ret.id = ret._id.toString();
      delete ret._id;
      delete ret.__v;
      delete ret.passwordHash;
      return ret;
    }
  }
});

module.exports = mongoose.model('User', UserSchema);
