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

    return dotProduct / (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB));
}

// documentId is REQUIRED now, so chunks never mix between PDFs
async function searchRelevantChunks(query, limit = 3, documentId) {
    if (!documentId) {
        throw new Error("documentId is required for vector search.");
    }

    try {
        const queryVector = await generateEmbedding(query);

        const document = await Document.findById(documentId).lean();

        if (!document) {
            throw new Error("Document not found for vector search.");
        }

        const relevantChunks = [];

        for (const chunk of document.chunks || []) {
            if (!chunk.embedding || chunk.embedding.length === 0) {
                continue;
            }

            relevantChunks.push({
                fileName: document.fileName,
                text: chunk.text,
                score: cosineSimilarity(queryVector, chunk.embedding),
            });
        }

        relevantChunks.sort((a, b) => b.score - a.score);

        return relevantChunks.slice(0, limit);
    } catch (error) {
        console.error("Vector Search Error:", error.message);
        throw error;
    }
}

module.exports = {
    searchRelevantChunks,
};