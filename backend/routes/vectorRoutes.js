const express = require("express");
const {
    searchRelevantChunks
} = require("../services/vectorSearchService");

const router = express.Router();

router.post("/search", async (req, res) => {
    try {
        const { query } = req.body;

        if (!query) {
            return res.status(400).json({
                message: "Query is required"
            });
        }

        console.log("Vector search query:", query);

        const results = await searchRelevantChunks(
            query,
            3
        );

        res.status(200).json({
            message: "Vector search successful",
            query: query,
            results: results
        });

    } catch (error) {
        console.error(
            "Vector route error:",
            error.message
        );

        res.status(500).json({
            message: "Vector search failed",
            error: error.message
        });
    }
});

module.exports = router;