const mongoose = require('mongoose');

const FlightSchema = new mongoose.Schema({
  flightNumber: { type: String, required: true },
  origin: { type: String, required: true },
  destination: { type: String, required: true },
  departureTime: { type: Date },
  arrivalTime: { type: Date },
  status: { type: String, enum: ['scheduled', 'on-time', 'delayed', 'cancelled'], default: 'scheduled' },
  aircraft: { type: mongoose.Schema.Types.ObjectId, ref: 'Aircraft', default: null },
  price: { type: Number, default: 0 },
  seats: { type: Number, default: 0 },
  bookedSeats: { type: Number, default: 0 },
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

module.exports = mongoose.model('Flight', FlightSchema);
