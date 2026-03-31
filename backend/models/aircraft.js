const mongoose = require('mongoose');

const AircraftSchema = new mongoose.Schema({
  model: { type: String, required: true },
  registration: { type: String, required: true, unique: true },
  capacity: { type: Number, default: 0 },
  available: { type: Boolean, default: true },
  createdAt: { type: Date, default: () => new Date() },
}, {
  toJSON: {
    transform(doc, ret) {
      ret.id = ret._id.toString();
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

module.exports = mongoose.model('Aircraft', AircraftSchema);
