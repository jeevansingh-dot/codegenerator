const mongoose = require("mongoose");


// =====================================================
// CHUNK SCHEMA
// =====================================================

const chunkSchema = new mongoose.Schema(
    {
        text: {
            type: String,
            required: true
        },

        embedding: {
            type: [Number],
            default: []
        }
    },
    {
        _id: false
    }
);


// =====================================================
// DOCUMENT SCHEMA
// =====================================================

const documentSchema = new mongoose.Schema(
    {
        fileName: {
            type: String,
            required: true
        },

        filePath: {
            type: String,
            required: true
        },

        pages: {
            type: Number,
            required: true
        },

        originalText: {
            type: String,
            required: true
        },


        // =================================================
        // VIVA LANGUAGE
        // =================================================

        vivaLanguage: {
            type: String,

            enum: [
                "Auto Detect",
                "English",
                "Hindi",
                "Hinglish"
            ],

            default: "Auto Detect"
        },


        // =================================================
        // CHUNKS
        // =================================================

        chunks: {
            type: [chunkSchema],
            default: []
        }
    },

    {
        timestamps: true
    }
);


module.exports =
    mongoose.model(
        "Document",
        documentSchema
    );