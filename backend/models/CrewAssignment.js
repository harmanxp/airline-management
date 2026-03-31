const mongoose = require('mongoose');

const CrewAssignmentSchema = new mongoose.Schema({
  flight: { type: mongoose.Schema.Types.ObjectId, ref: 'Flight', required: true },
  pilot: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  crew: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  assignedAt: { type: Date, default: () => new Date() },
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

module.exports = mongoose.model('CrewAssignment', CrewAssignmentSchema);
