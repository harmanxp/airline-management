const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  flight: { type: mongoose.Schema.Types.ObjectId, ref: 'Flight', required: true },
  seatNumber: { type: String, default: null },
  status: { type: String, enum: ['pending', 'approved', 'cancelled', 'refunded'], default: 'pending' },
  amount: { type: Number, default: 0 },
  createdAt: { type: Date, default: () => new Date() },
  refundedAt: { type: Date, default: null },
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

module.exports = mongoose.model('Booking', BookingSchema);
