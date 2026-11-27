console.log("TEST FILE STARTED");

require("dotenv").config();

const {
    GoogleGenerativeAI
} = require("@google/generative-ai");

const genAI =
    new GoogleGenerativeAI(
        process.env.GEMINI_API_KEY
    );

const model =
    genAI.getGenerativeModel({
        model: "gemini-3.5-flash-lite"
    });

async function testGemini() {

    console.log("================================");
    console.log("Gemini Speed Test Started");
    console.log("================================");

    const prompt = `
Answer this question in JSON only:

{
  "answer": "string"
}

Question:
What is 2 + 2?
`;

    const startTime = Date.now();

    console.log("Calling Gemini API...");

    try {

        const result =
            await model.generateContent(
                prompt
            );

        const response =
            result.response.text();

        const endTime =
            Date.now();

        const time =
            endTime - startTime;

        console.log(
            "Gemini Response:"
        );

        console.log(
            response
        );

        console.log(
            "================================"
        );

        console.log(
            "Response Time:",
            time,
            "ms"
        );

        console.log(
            "Response Time:",
            (time / 1000).toFixed(2),
            "seconds"
        );

        console.log(
            "================================"
        );

    } catch (error) {

        console.error(
            "Gemini Test Error:"
        );

        console.error(
            error.message
        );

    }
}

testGemini();