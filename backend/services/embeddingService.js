const {
    GoogleGenerativeAI
} = require("@google/generative-ai");

const genAI =
    new GoogleGenerativeAI(
        process.env.GEMINI_API_KEY
    );

const embeddingModel =
    genAI.getGenerativeModel({
        model: "gemini-embedding-001"
    });


// =====================================================
// GENERATE EMBEDDING
// =====================================================

async function generateEmbedding(text) {

    const maxRetries = 3;

    for (
        let attempt = 1;
        attempt <= maxRetries;
        attempt++
    ) {

        try {

            console.log(
                `Embedding attempt ${attempt}/${maxRetries}`
            );

            if (!text || !text.trim()) {

                throw new Error(
                    "Text for embedding is empty"
                );
            }

            const startTime =
                Date.now();

            const result =
                await embeddingModel.embedContent(
                    text
                );

            const apiTime =
                Date.now() - startTime;

            console.log(
                "Embedding API Time:",
                apiTime,
                "ms"
            );

            if (
                !result ||
                !result.embedding ||
                !result.embedding.values
            ) {

                throw new Error(
                    "Invalid embedding response from Gemini"
                );
            }

            const embedding =
                result.embedding.values;

            console.log(
                "Embedding generated successfully"
            );

            console.log(
                "Embedding dimensions:",
                embedding.length
            );

            return embedding;

        } catch (error) {

            console.error(
                `Embedding attempt ${attempt} failed`
            );

            console.error(
                "Error name:",
                error.name
            );

            console.error(
                "Error message:",
                error.message
            );

            console.error(
                "Full error:",
                error
            );

            if (
                attempt === maxRetries
            ) {

                throw new Error(
                    `Gemini embedding failed after ${maxRetries} attempts: ${error.message}`
                );
            }

            const waitTime =
                attempt * 2000;

            console.log(
                `Retrying in ${waitTime} ms...`
            );

            await new Promise(
                resolve =>
                    setTimeout(
                        resolve,
                        waitTime
                    )
            );
        }
    }
}


module.exports = {
    generateEmbedding
};