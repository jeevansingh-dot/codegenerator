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

async function testEvaluation() {

    console.log("==========================================");
    console.log("GEMINI EVALUATION SPEED TEST");
    console.log("==========================================");

    const userAnswer = "8.0";
    const idealAnswer = "7.0";
    const questionType = "MCQ";
    const examinerMode = "Friendly";

    const prompt = `
You are an AI Viva Examiner.

Question Type:
${questionType}

Examiner Mode:
${examinerMode}

Student Answer:
${userAnswer}

Ideal Answer:
${idealAnswer}

Evaluate correctness and understanding.

For MCQ or exact factual questions:
- Exact answer is required.
- If the answer does not match the ideal answer, it is incorrect.
- Do not give partial marks because an incorrect number is close.
- Example: ideal "7.0", student "8.0" = incorrect.

For Short Answer:
- Evaluate meaning and important concepts.
- Different wording is acceptable.

For Long Answer:
- Evaluate correctness, concepts, completeness and explanation.

Scoring:
10 = completely correct
7-9 = mostly correct
4-6 = partially correct
1-3 = mostly incorrect
0 = completely incorrect

Understanding level must be exactly:
Excellent, Good, Average, or Weak.

matchedConcepts = concepts correctly covered.
missingConcepts = important concepts missing.
incorrectConcepts = incorrect information.

Do not require an explanation if the question only asks for an exact fact.

Return ONLY JSON:

{
  "score": 0,
  "understandingLevel": "Weak",
  "understandingReason": "Short reason",
  "feedback": "Short feedback",
  "improvement": "Short improvement",
  "matchedConcepts": [],
  "missingConcepts": [],
  "incorrectConcepts": []
}
`;

    try {

        const startTime = Date.now();

        console.log("Calling Gemini...");
        console.log("Start time:", new Date().toLocaleTimeString());

        const result =
            await model.generateContent(
                prompt
            );

        const apiTime =
            Date.now() - startTime;

        console.log(
            "Gemini API response received."
        );

        console.log(
            "API Time:",
            apiTime,
            "ms"
        );

        console.log(
            "API Time:",
            (apiTime / 1000).toFixed(2),
            "seconds"
        );


        const response =
            result.response.text();

        const responseTime =
            Date.now() - startTime;

        console.log(
            "Response text received."
        );

        console.log(
            "Total Time:",
            responseTime,
            "ms"
        );

        console.log(
            "Total Time:",
            (responseTime / 1000).toFixed(2),
            "seconds"
        );


        console.log("------------------------------------------");

        console.log(
            "Gemini Response:"
        );

        console.log(response);

        console.log("------------------------------------------");

        console.log(
            "TEST COMPLETED"
        );

        console.log(
            "=========================================="
        );


    } catch (error) {

        console.error(
            "Gemini Evaluation Test Error:"
        );

        console.error(
            error.message
        );

    }
}

testEvaluation();