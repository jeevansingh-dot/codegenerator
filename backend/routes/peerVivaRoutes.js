
const express = require("express");
const router = express.Router();

const PeerVivaRoom = require("../models/peerVivaRoom");
const PeerVivaAnswer = require("../models/PeerVivaAnswer");
const Document = require("../models/Document");
const Question = require("../models/Question");

const {
    evaluateVivaAnswer,
    comparePeerAnswers
} = require("../services/geminiService");

// =====================================================
// HELPERS
// =====================================================

const comparisonLocks = new Map();

const ALLOWED_QUESTION_TYPES = [
    "MCQ",
    "Short Questions",
    "Long Questions",
    "Mixed Questions"
];

function normalizeName(name) {
    return String(name || "").trim().toLowerCase();
}

async function findRoom(roomId) {
    return PeerVivaRoom.findOne({
        roomId: String(roomId || "").trim().toUpperCase()
    });
}

function roomHasQuestion(room, questionId) {
    if (!room || !questionId) return false;

    if (room.questionIds && room.questionIds.length > 0) {
        return room.questionIds.some(
            id => String(id) === String(questionId)
        );
    }

    return false;
}

async function getRoomQuestions(room) {
    if (!room) return [];

    if (room.questionIds && room.questionIds.length > 0) {
        const questions = await Question.find({
            _id: { $in: room.questionIds },
            documentId: room.documentId
        }).lean();

        const questionMap = new Map(
            questions.map(question => [
                String(question._id),
                question
            ])
        );

        return room.questionIds
            .map(id => questionMap.get(String(id)))
            .filter(Boolean);
    }

    return Question.find({
        documentId: room.documentId
    })
        .sort({ createdAt: 1, _id: 1 })
        .lean();
}

// PeerVivaAnswer schema uses room ObjectId, not roomId string.
async function findParticipantAnswer(room, questionId, studentName) {
    const answers = await PeerVivaAnswer.find({
        room: room._id,
        questionId
    });

    return answers.find(
        item =>
            normalizeName(item.studentName) ===
            normalizeName(studentName)
    ) || null;
}

function getStoredComparison(answer) {
    return answer?.comparison || answer?.comparisonResult || null;
}

// =====================================================
// AUTOMATIC AI COMPARISON
// Runs only after BOTH participants answer the SAME question.
// =====================================================

async function runComparison(room, questionId) {
    if (!room || !questionId) {
        return {
            success: false,
            message: "Room or question ID is missing."
        };
    }

    if (!room.examinerStudent) {
        return {
            success: false,
            message: "Waiting for the second participant."
        };
    }

    if (!roomHasQuestion(room, questionId)) {
        return {
            success: false,
            message: "Question does not belong to this room."
        };
    }

    const lockKey = `${room.roomId}:${questionId}`;

    // Prevent duplicate AI calls for the same question.
    if (comparisonLocks.has(lockKey)) {
        return {
            success: false,
            inProgress: true,
            message: "AI comparison is in progress."
        };
    }

    comparisonLocks.set(lockKey, true);

    try {
        const question = await Question.findOne({
            _id: questionId,
            documentId: room.documentId
        });

        if (!question) {
            return {
                success: false,
                message: "Question not found."
            };
        }

        const [hostAnswer, examinerAnswer, document] =
            await Promise.all([
                findParticipantAnswer(
                    room,
                    question._id,
                    room.hostStudent
                ),
                findParticipantAnswer(
                    room,
                    question._id,
                    room.examinerStudent
                ),
                Document.findById(room.documentId)
            ]);

        // Do not compare until both answers exist.
        if (!hostAnswer || !examinerAnswer) {
            return {
                success: false,
                message: "Waiting for both answers."
            };
        }

        // If a comparison already exists on either record,
        // sync it to both records rather than calling AI again.
        const existingComparison =
            getStoredComparison(hostAnswer) ||
            getStoredComparison(examinerAnswer);

        if (existingComparison) {
            hostAnswer.comparison = existingComparison;
            examinerAnswer.comparison = existingComparison;

            await Promise.all([
                hostAnswer.save(),
                examinerAnswer.save()
            ]);

            return {
                success: true,
                comparison: existingComparison,
                alreadyCompared: true
            };
        }

        const selectedLanguage =
            room.vivaLanguage ||
            document?.vivaLanguage ||
            "English";

        // IMPORTANT:
        // geminiService.comparePeerAnswers expects ONE object.
        const comparison = await comparePeerAnswers({
            question: question.question,
            studentAName: room.hostStudent,
            studentAAnswer: hostAnswer.answer,
            studentBName: room.examinerStudent,
            studentBAnswer: examinerAnswer.answer,
            idealAnswer: question.idealAnswer,
            questionType: question.type || "Short Answer",
            selectedLanguage
        });

        if (!comparison) {
            throw new Error("AI returned an empty comparison.");
        }

        // Save the same AI comparison on both students' answers.
        hostAnswer.comparison = comparison;
        examinerAnswer.comparison = comparison;

        await Promise.all([
            hostAnswer.save(),
            examinerAnswer.save()
        ]);

        console.log(
            `AI comparison completed: room=${room.roomId}, question=${questionId}`
        );

        return {
            success: true,
            comparison
        };
    } catch (error) {
        console.error(
            `AI comparison failed for question ${questionId}:`,
            error
        );

        return {
            success: false,
            message: "AI comparison failed. It will be retried."
        };
    } finally {
        comparisonLocks.delete(lockKey);
    }
}

// =====================================================
// CREATE ROOM
// =====================================================

router.post("/create", async (req, res) => {
    try {
        const {
            documentId,
            hostStudent,
            questionType,
            questionCount,
            vivaLanguage,
            language
        } = req.body;

        if (!documentId || !String(hostStudent || "").trim()) {
            return res.status(400).json({
                message: "Document ID and host name are required."
            });
        }

        const document = await Document.findById(documentId);

        if (!document) {
            return res.status(404).json({
                message: "Document not found."
            });
        }

        if (
            questionType &&
            !ALLOWED_QUESTION_TYPES.includes(questionType)
        ) {
            return res.status(400).json({
                message: "Invalid question type."
            });
        }

        const allQuestions = await Question.find({ documentId })
            .sort({ createdAt: 1, _id: 1 })
            .select("_id question type difficulty options idealAnswer hint")
            .lean();

        if (!allQuestions.length) {
            return res.status(400).json({
                message: "No questions found. Generate questions first."
            });
        }

        const requestedCount =
            questionCount === undefined ||
            questionCount === null ||
            questionCount === ""
                ? allQuestions.length
                : Number(questionCount);

        if (
            !Number.isInteger(requestedCount) ||
            requestedCount < 1 ||
            requestedCount > 50
        ) {
            return res.status(400).json({
                message: "Question count must be between 1 and 50."
            });
        }

        if (allQuestions.length < requestedCount) {
            return res.status(400).json({
                message:
                    `Only ${allQuestions.length} questions are available. ` +
                    `Generate at least ${requestedCount} questions first.`
            });
        }

        const selectedQuestions = allQuestions.slice(
            0,
            requestedCount
        );

        let roomId;
        let existingRoom;

        do {
            roomId = Math.random()
                .toString(36)
                .substring(2, 8)
                .toUpperCase();

            existingRoom = await PeerVivaRoom.findOne({ roomId });
        } while (existingRoom);

        const room = await PeerVivaRoom.create({
            roomId,
            documentId,
            hostStudent: String(hostStudent).trim(),
            examinerStudent: "",
            status: "waiting",
            currentQuestion: 0,
            questionType: questionType || "Mixed Questions",
            questionCount: selectedQuestions.length,
            vivaLanguage:
                vivaLanguage ||
                language ||
                document.vivaLanguage ||
                "English",
            questionIds: selectedQuestions.map(
                question => question._id
            )
        });

        return res.status(201).json({
            message: "Peer Viva room created successfully.",
            roomId: room.roomId,
            room
        });
    } catch (error) {
        console.error("Create room error:", error);

        return res.status(500).json({
            message: "Failed to create Peer Viva room.",
            error: error.message
        });
    }
});

// =====================================================
// JOIN ROOM
// =====================================================

router.post("/join", async (req, res) => {
    try {
        const { roomId, examinerStudent } = req.body;

        if (
            !String(roomId || "").trim() ||
            !String(examinerStudent || "").trim()
        ) {
            return res.status(400).json({
                message: "Room ID and participant name are required."
            });
        }

        const room = await findRoom(roomId);

        if (!room) {
            return res.status(404).json({
                message: "Room not found. Check the room ID."
            });
        }

        const participantName = String(examinerStudent).trim();

        if (
            normalizeName(participantName) ===
            normalizeName(room.hostStudent)
        ) {
            return res.status(400).json({
                message: "Host and examiner must be different participants."
            });
        }

        if (room.status === "completed") {
            return res.status(400).json({
                message: "This room has already been completed."
            });
        }

        if (
            room.examinerStudent &&
            normalizeName(room.examinerStudent) !==
            normalizeName(participantName)
        ) {
            return res.status(400).json({
                message: "Another examiner has already joined this room."
            });
        }

        room.examinerStudent = participantName;
        room.status = "active";

        await room.save();

        return res.json({
            message: "Joined Peer Viva successfully.",
            roomId: room.roomId,
            room
        });
    } catch (error) {
        console.error("Join room error:", error);

        return res.status(500).json({
            message: "Failed to join Peer Viva room.",
            error: error.message
        });
    }
});

// =====================================================
// GET ROOM QUESTIONS
// =====================================================

router.get("/:roomId/questions", async (req, res) => {
    try {
        const room = await findRoom(req.params.roomId);

        if (!room) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        const questions = await getRoomQuestions(room);

        return res.json({
            roomId: room.roomId,
            questionType: room.questionType,
            questionCount: questions.length,
            currentQuestion: room.currentQuestion,
            questions
        });
    } catch (error) {
        console.error("Fetch room questions error:", error);

        return res.status(500).json({
            message: "Failed to fetch room questions.",
            error: error.message
        });
    }
});

// =====================================================
// GET ROOM DETAILS
// =====================================================

router.get("/:roomId", async (req, res) => {
    try {
        const room = await PeerVivaRoom.findOne({
            roomId: String(req.params.roomId)
                .trim()
                .toUpperCase()
        }).populate("documentId", "fileName vivaLanguage");

        if (!room) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        return res.json(room);
    } catch (error) {
        console.error("Get room error:", error);

        return res.status(500).json({
            message: "Failed to fetch room.",
            error: error.message
        });
    }
});

// =====================================================
// CHANGE CURRENT QUESTION
// =====================================================

router.put("/:roomId/question", async (req, res) => {
    try {
        const room = await findRoom(req.params.roomId);

        if (!room) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        if (room.status !== "active") {
            return res.status(400).json({
                message: "Room is not active."
            });
        }

        const questions = await getRoomQuestions(room);
        const index = Number(req.body.questionNumber);

        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= questions.length
        ) {
            return res.status(400).json({
                message: "Invalid question number.",
                totalQuestions: questions.length
            });
        }

        room.currentQuestion = index;
        await room.save();

        return res.json({
            message: "Current question updated.",
            currentQuestion: room.currentQuestion
        });
    } catch (error) {
        console.error("Change question error:", error);

        return res.status(500).json({
            message: "Failed to change question.",
            error: error.message
        });
    }
});

// =====================================================
// COMPLETE VIVA
// =====================================================

router.put("/:roomId/complete", async (req, res) => {
    try {
        const room = await findRoom(req.params.roomId);

        if (!room) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        room.status = "completed";
        await room.save();

        return res.json({
            message: "Peer Viva completed successfully.",
            room
        });
    } catch (error) {
        console.error("Complete viva error:", error);

        return res.status(500).json({
            message: "Failed to complete Peer Viva.",
            error: error.message
        });
    }
});

// =====================================================
// SUBMIT ANSWER + INDIVIDUAL AI EVALUATION
// + AUTOMATIC COMPARISON WHEN BOTH ANSWERS EXIST
// =====================================================

router.post("/:roomId/answer", async (req, res) => {
    try {
        const {
            studentName,
            questionId,
            answer
        } = req.body;

        const room = await findRoom(req.params.roomId);

        if (!room) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        if (room.status !== "active") {
            return res.status(400).json({
                message: "Room is not active."
            });
        }

        if (
            !String(studentName || "").trim() ||
            !questionId ||
            !String(answer || "").trim()
        ) {
            return res.status(400).json({
                message: "Student name, question ID and answer are required."
            });
        }

        const participantName = String(studentName).trim();

        const isHost =
            normalizeName(participantName) ===
            normalizeName(room.hostStudent);

        const isExaminer =
            normalizeName(participantName) ===
            normalizeName(room.examinerStudent);

        if (!isHost && !isExaminer) {
            return res.status(403).json({
                message: "This participant does not belong to this room."
            });
        }

        if (!roomHasQuestion(room, questionId)) {
            return res.status(400).json({
                message: "This question does not belong to this room."
            });
        }

        const question = await Question.findOne({
            _id: questionId,
            documentId: room.documentId
        });

        if (!question) {
            return res.status(404).json({
                message: "Question not found."
            });
        }

        const existingAnswer = await findParticipantAnswer(
            room,
            question._id,
            participantName
        );

        if (existingAnswer) {
            return res.status(409).json({
                message: "You have already answered this question.",
                answer: existingAnswer
            });
        }

        const document = await Document.findById(room.documentId);

        const selectedLanguage =
            room.vivaLanguage ||
            document?.vivaLanguage ||
            "English";

        // Evaluate each student's answer individually.
        const aiEvaluation = await evaluateVivaAnswer(
            String(answer).trim(),
            question.idealAnswer,
            question.type || "Short Answer",
            "Friendly",
            selectedLanguage
        );

        // The answer schema stores the room's MongoDB ObjectId.
        const savedAnswer = await PeerVivaAnswer.create({
            room: room._id,
            questionId: question._id,
            studentName: participantName,
            answer: String(answer).trim(),
            aiEvaluation: {
                ...(aiEvaluation || {}),
                evaluatedAt: new Date()
            }
        });

        // AUTOMATIC:
        // If the other participant has already answered this question,
        // comparePeerAnswers runs now without another button click.
        const comparisonResult = await runComparison(
            room,
            question._id
        );

        const updatedAnswer = await PeerVivaAnswer.findById(
            savedAnswer._id
        ).populate("questionId", "question difficulty type");

        return res.status(201).json({
            message: "Answer submitted and AI evaluation completed.",
            answer: updatedAnswer || savedAnswer,
            comparison: comparisonResult.success
                ? comparisonResult.comparison
                : null,
            comparisonPending: !comparisonResult.success,
            comparisonMessage: comparisonResult.message || (
                comparisonResult.success
                    ? "Both answers compared successfully."
                    : "Waiting for the other participant's answer."
            )
        });
    } catch (error) {
        console.error("Submit answer error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "You have already submitted an answer for this question."
            });
        }

        return res.status(500).json({
            message: "Failed to submit answer.",
            error: error.message
        });
    }
});

// =====================================================
// RETRY / FETCH PEER COMPARISON
// =====================================================

router.post("/:roomId/compare", async (req, res) => {
    try {
        const { questionId } = req.body;
        const room = await findRoom(req.params.roomId);

        if (!room) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        if (!questionId) {
            return res.status(400).json({
                message: "Question ID is required."
            });
        }

        const result = await runComparison(room, questionId);

        if (!result.success) {
            return res.status(result.inProgress ? 202 : 400).json({
                message: result.message,
                comparisonPending: true
            });
        }

        return res.json({
            message: "Peer answers compared successfully.",
            comparison: result.comparison,
            comparisonPending: false
        });
    } catch (error) {
        console.error("Compare answers error:", error);

        return res.status(500).json({
            message: "Failed to compare answers.",
            error: error.message
        });
    }
});

// =====================================================
// MANUAL PEER EVALUATION
// =====================================================

router.post("/:roomId/evaluate-manual", async (req, res) => {
    try {
        const {
            examinerStudent,
            studentName,
            questionId,
            score,
            feedback
        } = req.body;

        const room = await findRoom(req.params.roomId);

        if (!room) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        if (
            normalizeName(examinerStudent) !==
            normalizeName(room.examinerStudent)
        ) {
            return res.status(403).json({
                message: "Only the assigned examiner can evaluate answers."
            });
        }

        if (!roomHasQuestion(room, questionId)) {
            return res.status(400).json({
                message: "This question does not belong to this room."
            });
        }

        const numericScore = Number(score);

        if (
            !Number.isFinite(numericScore) ||
            numericScore < 0 ||
            numericScore > 10
        ) {
            return res.status(400).json({
                message: "Score must be between 0 and 10."
            });
        }

        const targetAnswer = await findParticipantAnswer(
            room,
            questionId,
            studentName
        );

        if (!targetAnswer) {
            return res.status(404).json({
                message: "The student's answer was not found."
            });
        }

        targetAnswer.peerEvaluation = {
            score: numericScore,
            feedback: String(feedback || "").trim(),
            evaluatedBy: room.examinerStudent,
            evaluatedAt: new Date()
        };

        await targetAnswer.save();

        return res.json({
            message: "Manual peer evaluation saved successfully.",
            answer: targetAnswer
        });
    } catch (error) {
        console.error("Manual evaluation error:", error);

        return res.status(500).json({
            message: "Failed to save manual evaluation.",
            error: error.message
        });
    }
});

// =====================================================
// GET ALL ANSWERS + RETRY MISSING COMPARISONS
// =====================================================

router.get("/:roomId/answers", async (req, res) => {
    try {
        const room = await findRoom(req.params.roomId);

        if (!room) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        const questions = await getRoomQuestions(room);

        let answers = await PeerVivaAnswer.find({
            room: room._id
        });

        // Each question is checked independently.
        // Old question comparisons do not block new question comparisons.
        for (const question of questions) {
            if (!room.examinerStudent) break;

            const questionAnswers = answers.filter(
                item =>
                    String(item.questionId) === String(question._id)
            );

            const hostAnswered = questionAnswers.some(
                item =>
                    normalizeName(item.studentName) ===
                    normalizeName(room.hostStudent)
            );

            const examinerAnswered = questionAnswers.some(
                item =>
                    normalizeName(item.studentName) ===
                    normalizeName(room.examinerStudent)
            );

            const comparisonExists = questionAnswers.some(
                item => Boolean(getStoredComparison(item))
            );

            if (
                hostAnswered &&
                examinerAnswered &&
                !comparisonExists
            ) {
                // If another request is currently comparing,
                // the next poll will retry automatically.
                await runComparison(room, question._id);
            }
        }

        // Fetch fresh records after any comparison attempts.
        answers = await PeerVivaAnswer.find({
            room: room._id
        })
            .populate("questionId", "question difficulty type")
            .sort({ createdAt: 1 });

        return res.json(answers);
    } catch (error) {
        console.error("Fetch room answers error:", error);

        return res.status(500).json({
            message: "Failed to fetch room answers.",
            error: error.message
        });
    }
});

module.exports = router;