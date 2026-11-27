const mongoose = require("mongoose");

const peerVivaAnswerSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PeerVivaRoom",
      required: true,
    },

    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },

    studentName: {
      type: String,
      required: true,
      trim: true,
    },

    answer: {
      type: String,
      required: true,
      trim: true,
    },

    // Individual student's AI evaluation
    aiEvaluation: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // Manual evaluation by Student B
    peerEvaluation: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // AI comparison of both students' answers
    comparison: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // Keep compatibility with older saved records
    comparisonResult: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// One answer per student per question in each room.
peerVivaAnswerSchema.index(
  {
    room: 1,
    questionId: 1,
    studentName: 1,
  },
  {
    unique: true,
  }
);

module.exports = mongoose.model(
  "PeerVivaAnswer",
  peerVivaAnswerSchema
);