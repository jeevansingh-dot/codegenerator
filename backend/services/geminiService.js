
const {
    GoogleGenerativeAI
} = require("@google/generative-ai");

// =====================================================
// GEMINI INITIALIZATION
// =====================================================

if (!process.env.GEMINI_API_KEY) {
    console.warn("Warning: GEMINI_API_KEY is missing.");
}

const genAI = new GoogleGenerativeAI(
    process.env.GEMINI_API_KEY
);

const model = genAI.getGenerativeModel({
    model: "gemini-3.5-flash-lite"
});

// =====================================================
// HELPER: PARSE GEMINI JSON
// =====================================================

function parseGeminiJSON(response) {
    const cleaned = response
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();

    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");

    if (firstBrace === -1 || lastBrace === -1) {
        throw new Error("Gemini did not return valid JSON.");
    }

    return JSON.parse(
        cleaned.slice(firstBrace, lastBrace + 1)
    );
}

// =====================================================
// GENERATE QUESTIONS
// Supports MCQ, Short, Long, Mixed and custom count
// =====================================================

async function generateQuestions(
    context,
    vivaLanguage = "Auto Detect",
    settings = {}
) {
    const questionType = settings.questionType || "MCQ";
    const questionCount = Number(settings.questionCount || 8);

    const allowedTypes = [
        "MCQ",
        "Short Questions",
        "Long Questions",
        "Mixed Questions"
    ];

    if (!allowedTypes.includes(questionType)) {
        throw new Error("Invalid question type selected.");
    }

    if (
        !Number.isInteger(questionCount) ||
        questionCount < 1 ||
        questionCount > 50
    ) {
        throw new Error(
            "Question count must be an integer between 1 and 50."
        );
    }

    let languageInstruction;

    if (vivaLanguage === "English") {
        languageInstruction =
            "Generate all question content in English only.";
    } else if (vivaLanguage === "Hindi") {
        languageInstruction =
            "Generate normal sentences in Hindi using Devanagari script. Technical terms may remain in English.";
    } else if (vivaLanguage === "Hinglish") {
        languageInstruction =
            "Generate natural Hinglish using Roman script only. Do not use Devanagari or pure English sentences.";
    } else {
        languageInstruction =
            "Detect the context language and keep the output consistent.";
    }

    let typeInstruction = "";

    if (questionType === "MCQ") {
        typeInstruction = `
QUESTION TYPE: MCQ ONLY

- Every question type must be "MCQ".
- Every MCQ must have exactly four non-empty options.
- Only one option should be correct.
- idealAnswer must identify the correct answer.
- Do not generate short-answer or long-answer questions.
`;
    } else if (questionType === "Short Questions") {
        typeInstruction = `
QUESTION TYPE: SHORT ANSWER ONLY

- Every question type must be "Short Answer".
- Ask focused questions answerable in a few sentences.
- idealAnswer should be concise and factually correct.
- Every question must have options: [].
- Do not generate MCQs or long-answer questions.
`;
    } else if (questionType === "Long Questions") {
        typeInstruction = `
QUESTION TYPE: LONG ANSWER ONLY

- Every question type must be "Long Answer".
- Ask questions that require detailed explanations.
- idealAnswer should contain enough detail for evaluation.
- Every question must have options: [].
- Do not generate MCQs or short-answer questions.
`;
    } else {
        typeInstruction = `
QUESTION TYPE: MIXED QUESTIONS

- Combine MCQ, Short Answer and Long Answer questions.
- Use exact type values: "MCQ", "Short Answer", "Long Answer".
- MCQ questions must have exactly four non-empty options.
- Short Answer and Long Answer questions must have options: [].
- When the count allows, include all three question types.
- For smaller counts, distribute types as evenly as practical.
`;
    }

    const prompt = `
You are an AI Viva Question Generator.

Generate exactly ${questionCount} unique viva questions using
ONLY the supplied context.

SELECTED LANGUAGE:
${vivaLanguage}

LANGUAGE INSTRUCTION:
${languageInstruction}

SELECTED QUESTION MODE:
${questionType}

${typeInstruction}

DIFFICULTY RULES:
- Use Easy, Medium and Hard difficulties.
- Distribute difficulties as evenly as practical.
- For one question, use Medium difficulty.
- For two or more questions, include different difficulties when practical.
- Do not generate extra questions to satisfy difficulty distribution.
- Generate exactly ${questionCount} questions in total.

CONTEXT:
${context}

Return ONLY valid JSON in this format:

{
  "questions": [
    {
      "question": "Question text",
      "type": "MCQ",
      "difficulty": "Easy",
      "options": [
        "Option A",
        "Option B",
        "Option C",
        "Option D"
      ],
      "idealAnswer": "Correct answer",
      "hint": "Short hint"
    }
  ]
}

STRICT RULES:
1. Generate exactly ${questionCount} questions.
2. Use only information supported by the supplied context.
3. Do not invent projects, technologies or facts.
4. Avoid duplicate questions.
5. Every question must contain question, type, difficulty,
   options, idealAnswer and hint.
6. Difficulty must be Easy, Medium or Hard.
7. MCQ must have exactly four non-empty options.
8. Non-MCQ questions must have options: [].
9. Match every question to the selected question mode.
10. Return valid JSON only.
11. Do not include markdown or code fences.
`;

    try {
        const startTime = Date.now();

        console.log("Generating questions:", {
            language: vivaLanguage,
            questionType,
            questionCount
        });

        const result = await model.generateContent(prompt);
        const response = result.response.text();

        console.log(
            "Question generation time:",
            Date.now() - startTime,
            "ms"
        );

        const parsed = parseGeminiJSON(response);

        if (!Array.isArray(parsed.questions)) {
            throw new Error(
                "Gemini response does not contain a valid questions array."
            );
        }

        if (parsed.questions.length !== questionCount) {
            throw new Error(
                `Requested ${questionCount} questions, but Gemini returned ${parsed.questions.length}. Please retry.`
            );
        }

        // Validate every generated question.
        for (let i = 0; i < parsed.questions.length; i++) {
            const question = parsed.questions[i];

            if (
                !question.question ||
                !question.type ||
                !question.idealAnswer
            ) {
                throw new Error(
                    `Question ${i + 1} is missing required fields.`
                );
            }

            if (
                !["Easy", "Medium", "Hard"].includes(
                    question.difficulty
                )
            ) {
                throw new Error(
                    `Question ${i + 1} has invalid difficulty.`
                );
            }

            if (questionType === "MCQ" && question.type !== "MCQ") {
                throw new Error(
                    `Question ${i + 1} is not an MCQ.`
                );
            }

            if (
                questionType === "Short Questions" &&
                question.type !== "Short Answer"
            ) {
                throw new Error(
                    `Question ${i + 1} is not a Short Answer question.`
                );
            }

            if (
                questionType === "Long Questions" &&
                question.type !== "Long Answer"
            ) {
                throw new Error(
                    `Question ${i + 1} is not a Long Answer question.`
                );
            }

            if (question.type === "MCQ") {
                if (
                    !Array.isArray(question.options) ||
                    question.options.length !== 4 ||
                    question.options.some(
                        option =>
                            typeof option !== "string" ||
                            !option.trim()
                    )
                ) {
                    throw new Error(
                        `Question ${i + 1} must have exactly four valid MCQ options.`
                    );
                }
            } else if (
                question.type === "Short Answer" ||
                question.type === "Long Answer"
            ) {
                question.options = [];
            } else {
                throw new Error(
                    `Question ${i + 1} has an unsupported type.`
                );
            }

            if (!question.hint) {
                question.hint = "";
            }
        }

        return JSON.stringify(parsed);
    } catch (error) {
        console.error(
            "Question Generation Error:",
            error.message
        );

        throw error;
    }
}

// =====================================================
// GENERATE ANSWER DIFF
// =====================================================

async function generateAnswerDiff(
    userAnswer,
    idealAnswer
) {
    const prompt = `
Compare the student's answer with the ideal answer.

Student Answer:
${userAnswer}

Ideal Answer:
${idealAnswer}

Return ONLY JSON:
{
  "matched": [],
  "missing": [],
  "incorrect": []
}

matched = correctly explained concepts
missing = important concepts not mentioned
incorrect = incorrectly explained concepts

Keep each item short.
`;

    try {
        const result = await model.generateContent(prompt);

        return parseGeminiJSON(
            result.response.text()
        );
    } catch (error) {
        console.error(
            "Answer Diff Error:",
            error.message
        );

        return {
            matched: [],
            missing: [],
            incorrect: []
        };
    }
}

// =====================================================
// DETECT LANGUAGE
// =====================================================

async function detectLanguage(text) {
    const prompt = `
Detect the language of this text.

English = normal English.
Hindi = Hindi written in Devanagari.
Hinglish = Hindi written in Roman script, often mixed with English.

Text:
${text}

Return exactly one word:
English
Hindi
Hinglish
`;

    try {
        const result = await model.generateContent(prompt);
        const response = result.response.text().trim();

        if (/\bHinglish\b/i.test(response)) {
            return "Hinglish";
        }

        if (/\bHindi\b/i.test(response)) {
            return "Hindi";
        }

        return "English";
    } catch (error) {
        console.error(
            "Language Detection Error:",
            error.message
        );

        return "English";
    }
}

// =====================================================
// EVALUATE ONE VIVA ANSWER
// =====================================================

async function evaluateVivaAnswer(
    userAnswer,
    idealAnswer,
    questionType,
    examinerMode = "Friendly",
    selectedLanguage = "Auto Detect"
) {
    let languageInstruction;

    if (selectedLanguage === "Hindi") {
        languageInstruction =
            "Write feedback in Hindi using Devanagari script.";
    } else if (selectedLanguage === "Hinglish") {
        languageInstruction =
            "Write feedback in natural Hinglish using Roman script only.";
    } else if (selectedLanguage === "English") {
        languageInstruction =
            "Write feedback in English only.";
    } else {
        languageInstruction =
            "Use the language of the student's answer.";
    }

    let examinerInstruction;

    if (examinerMode === "Strict") {
        examinerInstruction =
            "Be professional and critical. Clearly explain mistakes.";
    } else if (examinerMode === "Confusing") {
        examinerInstruction =
            "Encourage careful thinking. Do not provide false information.";
    } else {
        examinerInstruction =
            "Be supportive and explain mistakes politely.";
    }

    const prompt = `
You are an AI Viva Examiner.

Question type:
${questionType}

Examiner mode:
${examinerMode}

${examinerInstruction}

Language:
${selectedLanguage}

${languageInstruction}

Student answer:
${userAnswer}

Ideal answer:
${idealAnswer}

Score from 0 to 10:
10 = correct and complete
8-9 = mostly correct
6-7 = partially correct
4-5 = important concepts missing
1-3 = very weak
0 = incorrect or irrelevant

Use understandingLevel:
Excellent, Good, Average or Weak.

Return ONLY JSON:
{
  "score": 0,
  "language": "English",
  "understandingLevel": "Weak",
  "understandingReason": "Reason",
  "feedback": "Feedback",
  "improvement": "Improvement",
  "matchedConcepts": [],
  "missingConcepts": [],
  "incorrectConcepts": []
}
`;

    try {
        const result = await model.generateContent(prompt);

        const parsed = parseGeminiJSON(
            result.response.text()
        );

        if (selectedLanguage !== "Auto Detect") {
            parsed.language = selectedLanguage;
        }

        const score = Number(parsed.score);

        if (
            !Number.isFinite(score) ||
            score < 0 ||
            score > 10
        ) {
            throw new Error("Gemini returned an invalid score.");
        }

        parsed.score = score;

        return parsed;
    } catch (error) {
        console.error(
            "Viva Evaluation Error:",
            error.message
        );

        throw error;
    }
}

// =====================================================
// COMPARE TWO PEER VIVA ANSWERS
// =====================================================

async function comparePeerAnswers({
    question,
    studentAName,
    studentAAnswer,
    studentBName,
    studentBAnswer,
    idealAnswer,
    questionType = "Short Answer",
    selectedLanguage = "English"
}) {
    if (
        !question ||
        !studentAName?.trim() ||
        !studentBName?.trim() ||
        !studentAAnswer?.trim() ||
        !studentBAnswer?.trim() ||
        !idealAnswer
    ) {
        throw new Error(
            "Question, both student names, both answers and ideal answer are required."
        );
    }

    if (
        studentAName.trim().toLowerCase() ===
        studentBName.trim().toLowerCase()
    ) {
        throw new Error(
            "Both students must have different names."
        );
    }

    let languageInstruction;

    if (selectedLanguage === "Hindi") {
        languageInstruction =
            "Write all feedback in Hindi using Devanagari script.";
    } else if (selectedLanguage === "Hinglish") {
        languageInstruction =
            "Write all feedback in natural Hinglish using Roman script only.";
    } else if (selectedLanguage === "English") {
        languageInstruction =
            "Write all feedback in English only.";
    } else {
        languageInstruction =
            "Use a consistent language appropriate to the viva.";
    }

    const prompt = `
You are an impartial AI Viva Competition Judge.

Compare both answers to the SAME question.

QUESTION:
${question}

QUESTION TYPE:
${questionType}

IDEAL ANSWER:
${idealAnswer}

STUDENT A:
${studentAName}

STUDENT A ANSWER:
${studentAAnswer}

STUDENT B:
${studentBName}

STUDENT B ANSWER:
${studentBAnswer}

SELECTED LANGUAGE:
${selectedLanguage}

LANGUAGE INSTRUCTION:
${languageInstruction}

EVALUATION RULES:
1. Evaluate correctness, conceptual understanding,
   important concepts and completeness.
2. Judge meaning, not exact wording.
3. Do not reward length alone.
4. Accept alternative explanations if they are correct.
5. Do not invent facts.
6. Give each answer a score from 0 to 10.
7. Explain each student's strengths and missing concepts.
8. Compare the answers fairly and impartially.
9. Winner must be Student A's exact name, Student B's exact
   name, or "Tie".
10. If both answers have equal quality, choose "Tie".
11. Explain the decision.
12. The supplied ideal answer must be returned unchanged.

Return ONLY valid JSON in this format:

{
  "studentA": {
    "name": "Student A name",
    "score": 0,
    "feedback": "Evaluation",
    "strengths": [],
    "missingConcepts": []
  },
  "studentB": {
    "name": "Student B name",
    "score": 0,
    "feedback": "Evaluation",
    "strengths": [],
    "missingConcepts": []
  },
  "winner": "Tie",
  "comparisonReason": "Reason",
  "idealAnswer": "Ideal answer"
}

Return JSON only. No markdown or code fences.
`;

    try {
        console.log(
            "Starting direct AI comparison of peer answers..."
        );

        const startTime = Date.now();

        const result = await model.generateContent(prompt);

        const parsed = parseGeminiJSON(
            result.response.text()
        );

        console.log(
            "Peer comparison time:",
            Date.now() - startTime,
            "ms"
        );

        const scoreA = Number(parsed.studentA?.score);
        const scoreB = Number(parsed.studentB?.score);

        if (
            !Number.isFinite(scoreA) ||
            !Number.isFinite(scoreB) ||
            scoreA < 0 ||
            scoreA > 10 ||
            scoreB < 0 ||
            scoreB > 10
        ) {
            throw new Error(
                "Gemini returned invalid comparison scores."
            );
        }

        parsed.studentA.name = studentAName;
        parsed.studentA.score = scoreA;

        parsed.studentB.name = studentBName;
        parsed.studentB.score = scoreB;

        // Always use the authoritative answer from the database.
        parsed.idealAnswer = idealAnswer;

        // Keep the winner consistent with the returned scores.
        if (scoreA === scoreB) {
            parsed.winner = "Tie";
        } else if (scoreA > scoreB) {
            parsed.winner = studentAName;
        } else {
            parsed.winner = studentBName;
        }

        if (
            typeof parsed.comparisonReason !== "string" ||
            !parsed.comparisonReason.trim()
        ) {
            parsed.comparisonReason =
                "Both answers were compared against the ideal answer.";
        }

        return parsed;
    } catch (error) {
        console.error(
            "Peer Answer Comparison Error:",
            error.message
        );

        throw error;
    }
}

// =====================================================
// EXPORT FUNCTIONS
// =====================================================

module.exports = {
    generateQuestions,
    generateAnswerDiff,
    detectLanguage,
    evaluateVivaAnswer,
    comparePeerAnswers
};