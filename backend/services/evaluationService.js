const express = require("express");

const Question =
    require("../models/Question");

const {
    evaluateVivaAnswer
} = require("../services/geminiService");

const router =
    express.Router();


// =====================================================
// EVALUATE VIVA ANSWER
// =====================================================

router.post(
    "/evaluate",
    async (req, res) => {

        // ==========================================
        // TOTAL ROUTE TIMER
        // ==========================================

        const routeStartTime =
            Date.now();

        console.log("");
        console.log(
            "=========================================="
        );

        console.log(
            "VIVA EVALUATION ROUTE STARTED"
        );


        try {

            const {
                questionId,
                userAnswer,
                examinerMode
            } = req.body;


            // ==========================================
            // VALIDATE QUESTION ID
            // ==========================================

            if (!questionId) {

                return res.status(400).json({

                    message:
                        "Question ID is required"

                });

            }


            // ==========================================
            // VALIDATE ANSWER
            // ==========================================

            if (
                !userAnswer ||
                !userAnswer.trim()
            ) {

                return res.status(400).json({

                    message:
                        "User answer is required"

                });

            }


            console.log(
                "Question ID:",
                questionId
            );

            console.log(
                "Student Answer:",
                userAnswer
            );

            console.log(
                "Examiner Mode:",
                examinerMode ||
                "Friendly"
            );


            // ==========================================
            // FIND QUESTION
            // ==========================================

            const questionStartTime =
                Date.now();

            console.log(
                "⏱️ Finding question in MongoDB..."
            );


            const question =
                await Question.findById(
                    questionId
                );


            console.log(
                "⏱️ MongoDB question lookup:",
                Date.now() -
                questionStartTime,
                "ms"
            );


            // ==========================================
            // QUESTION NOT FOUND
            // ==========================================

            if (!question) {

                return res.status(404).json({

                    message:
                        "Question not found"

                });

            }


            // ==========================================
            // LOG QUESTION DETAILS
            // ==========================================

            console.log(
                "=========================================="
            );

            console.log(
                "Question:",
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
                "Ideal Answer:",
                question.idealAnswer
            );

            console.log(
                "=========================================="
            );


            // ==========================================
            // AI EVALUATION
            // ==========================================

            console.log(
                "⏱️ Starting evaluateVivaAnswer..."
            );

            const aiStartTime =
                Date.now();


            const aiEvaluation =
                await evaluateVivaAnswer(

                    userAnswer,

                    question.idealAnswer,

                    question.type,

                    examinerMode ||
                    "Friendly"

                );


            console.log(
                "⏱️ evaluateVivaAnswer completed in:",
                Date.now() -
                aiStartTime,
                "ms"
            );


            // ==========================================
            // SCORE
            // ==========================================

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


            // ==========================================
            // UNDERSTANDING
            // ==========================================

            const understandingLevel =
                aiEvaluation
                    .understandingLevel ||
                "Weak";


            const understandingReason =
                aiEvaluation
                    .understandingReason ||
                "The answer was evaluated against the ideal answer.";


            // ==========================================
            // FEEDBACK
            // ==========================================

            const feedback =
                aiEvaluation.feedback ||
                "Your answer has been evaluated.";


            // ==========================================
            // IMPROVEMENT
            // ==========================================

            const improvement =
                aiEvaluation.improvement ||
                "Try to explain the concept more clearly.";


            // ==========================================
            // MATCHED CONCEPTS
            // ==========================================

            const matchedConcepts =
                Array.isArray(
                    aiEvaluation.matchedConcepts
                )
                    ? aiEvaluation.matchedConcepts
                    : [];


            // ==========================================
            // MISSING CONCEPTS
            // ==========================================

            const missingConcepts =
                Array.isArray(
                    aiEvaluation.missingConcepts
                )
                    ? aiEvaluation.missingConcepts
                    : [];


            // ==========================================
            // INCORRECT CONCEPTS
            // ==========================================

            const incorrectConcepts =
                Array.isArray(
                    aiEvaluation.incorrectConcepts
                )
                    ? aiEvaluation.incorrectConcepts
                    : [];


            // ==========================================
            // ROUTE TOTAL TIME
            // ==========================================

            const routeTime =
                Date.now() -
                routeStartTime;


            console.log(
                "=========================================="
            );

            console.log(
                "⏱️ TOTAL ROUTE TIME:",
                routeTime,
                "ms"
            );

            console.log(
                "⏱️ TOTAL ROUTE TIME:",
                (routeTime / 1000)
                    .toFixed(2),
                "seconds"
            );

            console.log(
                "Sending response to frontend..."
            );


            // ==========================================
            // SEND RESPONSE
            // ==========================================

            res.status(200).json({

                message:
                    "Answer evaluated successfully",

                score,

                understandingLevel,

                understandingReason,

                feedback,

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

                matchedConcepts,

                missingConcepts,

                incorrectConcepts

            });


            console.log(
                "Response sent successfully."
            );

            console.log(
                "=========================================="
            );


        } catch (error) {

            console.error(
                "=========================================="
            );

            console.error(
                "Evaluation Error:"
            );

            console.error(
                error
            );

            console.error(
                "=========================================="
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