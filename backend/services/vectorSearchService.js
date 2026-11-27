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

async function searchRelevantChunks(query, limit = 3) {
    try {
        // 1. Convert query into embedding
        const queryVector = await generateEmbedding(query);

        // 2. MongoDB Atlas Vector Search
        const documents = await Document.aggregate([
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
                    chunks: 1,
                    documentScore: {
                        $meta: "vectorSearchScore"
                    }
                }
            }
        ]);

        // 3. Find most relevant chunks
        const relevantChunks = [];

        for (const document of documents) {
            for (const chunk of document.chunks) {

                if (
                    !chunk.embedding ||
                    chunk.embedding.length === 0
                ) {
                    continue;
                }

                const score = cosineSimilarity(
                    queryVector,
                    chunk.embedding
                );

                relevantChunks.push({
                    fileName: document.fileName,
                    text: chunk.text,
                    score: score
                });
            }
        }

        // 4. Sort chunks by similarity
        relevantChunks.sort(
            (a, b) => b.score - a.score
        );

        // 5. Return top relevant chunks
        return relevantChunks.slice(0, limit);

    } catch (error) {
        console.error(
            "Vector Search Error:",
            error.message
        );

        throw error;
    }
}

module.exports = {
    searchRelevantChunks
};