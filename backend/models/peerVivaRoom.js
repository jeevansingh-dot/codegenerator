
const mongoose = require("mongoose");

const peerVivaRoomSchema = new mongoose.Schema(
    {
        roomId: {
            type: String,
            required: true,
            unique: true
        },

        documentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Document",
            required: true
        },

        hostStudent: {
            type: String,
            required: true
        },

        examinerStudent: {
            type: String,
            default: ""
        },

        status: {
            type: String,
            enum: ["waiting", "active", "completed"],
            default: "waiting"
        },

        currentQuestion: {
            type: Number,
            default: 0
        },

        // Settings selected for this room
        questionType: {
            type: String,
            enum: [
                "MCQ",
                "Short Questions",
                "Long Questions",
                "Mixed Questions"
            ],
            default: "MCQ"
        },

        questionCount: {
            type: Number,
            min: 1,
            max: 50,
            default: 8
        },

        vivaLanguage: {
            type: String,
            default: "English"
        },

        // Snapshot of the questions assigned to this room.
        // Existing questions are referenced instead of regenerated.
        questionIds: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "Question"
        }]
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model(
    "PeerVivaRoom",
    peerVivaRoomSchema
);