const mongoose = require("mongoose");
const Document = require("../models/Document");
const { generateEmbedding } = require("./embeddingService");

function cosineSimilarity(vectorA, vectorB) {
    let dotProduct = 0;
    let magnitudeA = 0;
    let magnitudeB = 0;

    for (let i = 0; i < vectorA.length; i++) {
        dotProduct += vectorA[i] * vectorB[i];
        magnitudeA += vectorA[i] * vectorA[i];
        magnitudeB += vectorB[i] * vectorB[i];
    }

    if (magnitudeA === 0 || magnitudeB === 0) {
        return 0;
    }

    return (
        dotProduct /
        (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB))
    );
}

async function searchRelevantChunks(query, limit = 3, documentId = null) {
    try {
        // 1. Convert query into embedding
        const queryVector = await generateEmbedding(query);

        let documents;

        if (documentId) {
            // Search ONLY inside the given document (no cross-PDF mixing)
            const document = await Document.findById(documentId).lean();
            documents = document ? [document] : [];
        } else {
            // Fallback: old behaviour (all documents)
            documents = await Document.aggregate([
                {
                    $vectorSearch: {
                        index: "vector_index",
                        path: "chunks.embedding",
                        queryVector: queryVector,
                        numCandidates: 50,
                        limit: 5
                    }
                },
                {
                    $project: {
                        fileName: 1,
                        chunks: 1
                    }
                }
            ]);
        }

        // 2. Score chunks by cosine similarity
        const relevantChunks = [];

        for (const document of documents) {
            for (const chunk of document.chunks || []) {
                if (!chunk.embedding || chunk.embedding.length === 0) {
                    continue;
                }

                const score = cosineSimilarity(queryVector, chunk.embedding);

                relevantChunks.push({
                    fileName: document.fileName,
                    text: chunk.text,
                    score: score
                });
            }
        }

        // 3. Sort and return top chunks
        relevantChunks.sort((a, b) => b.score - a.score);

        return relevantChunks.slice(0, limit);
    } catch (error) {
        console.error("Vector Search Error:", error.message);
        throw error;
    }
}

module.exports = {
    searchRelevantChunks
};