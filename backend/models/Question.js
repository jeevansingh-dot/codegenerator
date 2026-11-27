const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
    {
        documentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Document",
            required: true
        },

        question: {
            type: String,
            required: true
        },

        type: {
            type: String,
            required: true
        },

        difficulty: {
            type: String,
            required: true
        },

        options: {
            type: [String],
            default: []
        },

        idealAnswer: {
            type: String,
            required: true
        },

        hint: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Question", questionSchema);