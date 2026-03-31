const mongoose = require('mongoose');

const PaymentSchema = new mongoose.Schema({
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  method: { type: String, enum: ['upi', 'card', 'netbanking', 'wallet'], required: true },
  status: { type: String, enum: ['pending', 'processing', 'completed', 'failed', 'refunded'], default: 'pending' },
  transactionId: { type: String, unique: true },
  upiId: { type: String }, // For UPI payments
  cardDetails: {
    last4: { type: String },
    brand: { type: String }
  },
  paymentGateway: { type: String, default: 'SkyWings Pay' },
  createdAt: { type: Date, default: () => new Date() },
  completedAt: { type: Date },
  refundedAt: { type: Date },
}, {
  toJSON: {
    transform(doc, ret) {
      ret.id = ret._id.toString();
      delete ret._id;
      delete ret.__v;
      delete ret.cardDetails; // Don't expose card details
      return ret;
    }
  }
});

module.exports = mongoose.model('Payment', PaymentSchema);