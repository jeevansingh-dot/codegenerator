const express = require("express");

const Question =
    require("../models/Question");

const Document =
    require("../models/Document");

const {
    evaluateVivaAnswer,
    detectLanguage
} = require("../services/geminiService");


const router =
    express.Router();


// =====================================================
// DETECT LANGUAGE
// =====================================================

router.post(
    "/detect-language",

    async (req, res) => {

        try {

            const {
                text
            } = req.body;


            if (
                !text ||
                !text.trim()
            ) {

                return res.status(400).json({

                    message:
                        "Text is required"

                });

            }


            const language =
                await detectLanguage(
                    text
                );


            res.status(200).json({

                message:
                    "Language detected successfully",

                language:
                    language

            });


        } catch (error) {

            console.error(
                "Language Detection Route Error:",
                error
            );


            res.status(500).json({

                message:
                    "Language detection failed",

                error:
                    error.message

            });

        }

    }
);


// =====================================================
// EVALUATE ANSWER
// =====================================================

router.post(
    "/evaluate",

    async (req, res) => {

        const routeStartTime =
            Date.now();


        try {

            const {
                questionId,
                userAnswer,
                examinerMode
            } = req.body;


            // =================================================
            // VALIDATION
            // =================================================

            if (!questionId) {

                return res.status(400).json({

                    message:
                        "Question ID is required"

                });

            }


            if (
                !userAnswer ||
                !userAnswer.trim()
            ) {

                return res.status(400).json({

                    message:
                        "User answer is required"

                });

            }


            // =================================================
            // FIND QUESTION
            // =================================================

            const question =
                await Question.findById(
                    questionId
                );


            if (!question) {

                return res.status(404).json({

                    message:
                        "Question not found"

                });

            }


            console.log("");
            console.log(
                "=========================================="
            );


            console.log(
                "Evaluating question:",
                question.question
            );


            console.log(
                "Question Type:",
                question.type
            );


            console.log(
                "Difficulty:",
                question.difficulty
            );


            console.log(
                "Examiner Mode:",
                examinerMode ||
                "Friendly"
            );


            console.log(
                "Student Answer:",
                userAnswer
            );


            console.log(
                "Ideal Answer:",
                question.idealAnswer
            );


            // =================================================
            // FIND DOCUMENT
            // =================================================

            const document =
                await Document.findById(
                    question.documentId
                );


            if (!document) {

                return res.status(404).json({

                    message:
                        "Document associated with question not found"

                });

            }


            // =================================================
            // GET SELECTED LANGUAGE
            // =================================================

            const vivaLanguage =
                document.vivaLanguage ||
                "Auto Detect";


            console.log(
                "Selected Viva Language:",
                vivaLanguage
            );


            console.log(
                "Sending selected language to Gemini:",
                vivaLanguage
            );


            // =================================================
            // AI EVALUATION
            // =================================================

            const aiEvaluation =
                await evaluateVivaAnswer(

                    userAnswer,

                    question.idealAnswer,

                    question.type,

                    examinerMode ||
                        "Friendly",

                    vivaLanguage

                );


            console.log(
                "AI Evaluation Result:",
                aiEvaluation
            );


            // =================================================
            // SCORE
            // =================================================

            const score =
                Math.max(

                    0,

                    Math.min(

                        10,

                        Number(
                            aiEvaluation.score ||
                            0
                        )

                    )

                );


            // =================================================
            // LANGUAGE
            // =================================================

            const language =
                vivaLanguage !==
                "Auto Detect"

                    ? vivaLanguage

                    : (
                        aiEvaluation.language ||
                        "English"
                    );


            // =================================================
            // UNDERSTANDING
            // =================================================

            const understandingLevel =
                aiEvaluation
                    .understandingLevel ||
                "Weak";


            const understandingReason =
                aiEvaluation
                    .understandingReason ||
                "The answer was evaluated against the ideal answer.";


            // =================================================
            // FEEDBACK
            // =================================================

            const feedback =
                aiEvaluation.feedback ||
                "Your answer has been evaluated.";


            // =================================================
            // IMPROVEMENT
            // =================================================

            const improvement =
                aiEvaluation.improvement ||
                "Try to explain the concept more clearly.";


            // =================================================
            // SEMANTIC CONCEPTS
            // =================================================

            const matchedConcepts =
                Array.isArray(
                    aiEvaluation
                        .matchedConcepts
                )

                    ? aiEvaluation
                        .matchedConcepts

                    : [];


            const missingConcepts =
                Array.isArray(
                    aiEvaluation
                        .missingConcepts
                )

                    ? aiEvaluation
                        .missingConcepts

                    : [];


            const incorrectConcepts =
                Array.isArray(
                    aiEvaluation
                        .incorrectConcepts
                )

                    ? aiEvaluation
                        .incorrectConcepts

                    : [];


            // =================================================
            // TOTAL TIME
            // =================================================

            const routeTime =
                Date.now() -
                routeStartTime;


            console.log(
                "TOTAL EVALUATION ROUTE TIME:",
                routeTime,
                "ms"
            );


            // =================================================
            // RESPONSE
            // =================================================

            res.status(200).json({

                message:
                    "Answer evaluated successfully",

                // Selected viva language
                vivaLanguage:
                    vivaLanguage,

                // Actual output language
                language:
                    language,

                score:
                    score,

                understandingLevel:
                    understandingLevel,

                understandingReason:
                    understandingReason,

                feedback:
                    feedback,

                improvement:
                    improvement,

                examinerMode:
                    examinerMode ||
                    "Friendly",

                questionType:
                    question.type,

                difficulty:
                    question.difficulty,

                idealAnswer:
                    question.idealAnswer,

                matchedConcepts:
                    matchedConcepts,

                missingConcepts:
                    missingConcepts,

                incorrectConcepts:
                    incorrectConcepts

            });


            console.log(
                "=========================================="
            );


        } catch (error) {

            console.error(
                "Evaluation Error:",
                error
            );


            res.status(500).json({

                message:
                    "Answer evaluation failed",

                error:
                    error.message

            });

        }

    }
);


module.exports =
    router;