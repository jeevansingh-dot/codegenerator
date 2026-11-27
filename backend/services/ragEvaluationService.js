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

async function evaluateAnswerWithContext(
    question,
    idealAnswer,
    userAnswer,
    context,
    examinerMode = "Friendly"
) {

    let modeInstruction = "";

    if (examinerMode === "Friendly") {

        modeInstruction = `
Examiner Mode: Friendly

Be supportive and encouraging.
Point out mistakes politely.
Help the student understand how to improve.
Do not be unnecessarily harsh.
`;

    } else if (examinerMode === "Strict") {

        modeInstruction = `
Examiner Mode: Strict

Evaluate the answer carefully and critically.
Do not give marks for vague or incomplete answers.
Clearly identify missing technical points.
Be professional and direct.
Do not insult the student.
`;

    } else if (examinerMode === "Confusing") {

        modeInstruction = `
Examiner Mode: Confusing

Act like a challenging viva examiner.
Pay attention to contradictions,
incomplete explanations and weak understanding.
Keep the evaluation professional and understandable.
`;
    }


    const prompt = `
You are an AI viva examiner.

Evaluate the student's answer using:

1. The question
2. The ideal answer
3. Relevant document context
4. Examiner personality mode

QUESTION:
${question}

IDEAL ANSWER:
${idealAnswer}

STUDENT ANSWER:
${userAnswer}

RELEVANT DOCUMENT CONTEXT:
${context}

${modeInstruction}


UNDERSTANDING CHECK:

Determine whether the student actually understands
the concept asked in the question.

Use exactly one of these levels:

"Good Understanding"
"Partial Understanding"
"Poor Understanding"

Also provide a short explanation for why
you selected that understanding level.


SCORING:

Give a score between 0 and 10.

Consider:

- Correctness
- Completeness
- Technical understanding
- Relevance
- Whether the answer matches the provided document


Return ONLY valid JSON in exactly this format:

{
  "score": 0,
  "feedback": "Short feedback about the student's answer",
  "improvement": "How the student can improve the answer",
  "understandingLevel": "Good Understanding",
  "understandingReason": "Short reason explaining the understanding level"
}

Important:

- score must be between 0 and 10
- understandingLevel must be exactly one of:
  "Good Understanding"
  "Partial Understanding"
  "Poor Understanding"
- Keep feedback short and useful.
- Keep understandingReason short.
- Evaluate only using the question, ideal answer and provided document context.
- Do not include markdown.
- Do not include extra text.
`;

    const result =
        await model.generateContent(
            prompt
        );

    const response =
        result.response
            .text()
            .trim();

    return response;
}


module.exports = {
    evaluateAnswerWithContext
};