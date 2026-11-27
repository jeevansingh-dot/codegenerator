
const express = require("express");

const Document = require("../models/Document");
const Question = require("../models/Question");

const { generateQuestions } = require("../services/geminiService");
const { searchRelevantChunks } = require("../services/vectorSearchService");

const router = express.Router();

const VALID_QUESTION_TYPES = [
  "MCQ",
  "Short Questions",
  "Long Questions",
  "Mixed Questions",
];

// =====================================================
// GENERATE QUESTIONS
// =====================================================

router.post("/generate/:documentId", async (req, res) => {
  try {
    const { documentId } = req.params;

    const {
      questionType = "MCQ",
      questionCount = 8,
      language,
    } = req.body || {};

    // Validate question type
    if (!VALID_QUESTION_TYPES.includes(questionType)) {
      return res.status(400).json({
        message: "Invalid question type.",
        allowedTypes: VALID_QUESTION_TYPES,
      });
    }

    // Validate question count
    const count = Number(questionCount);

    if (!Number.isInteger(count) || count < 1 || count > 50) {
      return res.status(400).json({
        message: "Question count must be an integer between 1 and 50.",
      });
    }

    // Find document
    const document = await Document.findById(documentId);

    if (!document) {
      return res.status(404).json({
        message: "Document not found.",
      });
    }

    const vivaLanguage =
      language || document.vivaLanguage || "Auto Detect";

    console.log("\n==========================================");
    console.log("RAG QUESTION GENERATION");
    console.log("Document:", document.fileName);
    console.log("Language:", vivaLanguage);
    console.log("Question type:", questionType);
    console.log("Requested question count:", count);
    console.log("==========================================");

    // Search queries
    const searchQueries = [
      "What are the main technologies, programming languages, frameworks, databases and technical skills mentioned in this document?",
      "What projects, applications, features and technologies are described in this document?",
      "What education, experience, achievements, certifications and important details are mentioned in this document?",
    ];

    const retrievedChunks = [];

    // Vector search
    for (const query of searchQueries) {
      console.log("Vector search:", query);

      const results = await searchRelevantChunks(query, 3);
      retrievedChunks.push(...results);
    }

    // Remove duplicate chunks
    const uniqueChunks = [];
    const seenTexts = new Set();

    for (const result of retrievedChunks) {
      if (
        result.text &&
        !seenTexts.has(result.text)
      ) {
        seenTexts.add(result.text);
        uniqueChunks.push(result);
      }
    }

    // Sort by relevance
    uniqueChunks.sort((a, b) => (b.score || 0) - (a.score || 0));

    const topChunks = uniqueChunks.slice(0, 7);

    if (topChunks.length === 0) {
      return res.status(400).json({
        message:
          "No relevant PDF content was retrieved. Check PDF text extraction and vector search.",
      });
    }

    // Create RAG context
    const context = topChunks
      .map(
        (chunk, index) =>
          `--- Context ${index + 1} ---\n${chunk.text}`
      )
      .join("\n\n");

    console.log("RAG context created.");
    console.log("Sending selected settings to Gemini...");

    // IMPORTANT:
    // geminiService.js must be updated to accept the third argument.
    const generatedResponse = await generateQuestions(
      context,
      vivaLanguage,
      {
        questionType,
        questionCount: count,
      }
    );

    // Clean response
    const cleanedResponse = generatedResponse
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    // Parse JSON
    const parsedResponse = JSON.parse(cleanedResponse);
    const generatedQuestions = parsedResponse.questions;

    if (
      !Array.isArray(generatedQuestions) ||
      generatedQuestions.length === 0
    ) {
      throw new Error(
        "Gemini did not return a valid questions array."
      );
    }

    if (generatedQuestions.length !== count) {
      console.warn(
        `Requested ${count} questions, but Gemini returned ${generatedQuestions.length}.`
      );
    }

    // Validate and normalize generated questions
    const questionsToSave = generatedQuestions.map((question, index) => {
      if (
        !question.question ||
        !question.type ||
        !question.idealAnswer
      ) {
        throw new Error(
          `Generated question ${index + 1} is missing required fields.`
        );
      }

      return {
        documentId,
        question: question.question,
        type: question.type,
        difficulty: question.difficulty || "Medium",
        options: Array.isArray(question.options)
          ? question.options
          : [],
        idealAnswer: question.idealAnswer,
        hint: question.hint || "",
      };
    });

    // Save new questions first. Keep existing questions if saving fails.
    const savedQuestions = await Question.insertMany(questionsToSave);

    // Delete old questions only after new questions have been saved.
    // This prevents losing the old set if generation or insertion fails.
    await Question.deleteMany({
      documentId,
      _id: { $nin: savedQuestions.map((question) => question._id) },
    });

    console.log(`${savedQuestions.length} questions saved.`);
    console.log("Question type:", questionType);
    console.log("Requested count:", count);

    return res.status(200).json({
      message: "Questions generated successfully using RAG.",
      documentId,
      vivaLanguage,
      questionType,
      requestedQuestionCount: count,
      generatedQuestionCount: savedQuestions.length,
      retrievedChunks: topChunks.length,
      questions: savedQuestions,
    });
  } catch (error) {
    console.error("Question Generation Error:", error);

    return res.status(500).json({
      message: "Question generation failed.",
      error: error.message,
    });
  }
});

// =====================================================
// GET QUESTIONS
// =====================================================

router.get("/:documentId", async (req, res) => {
  try {
    const { documentId } = req.params;

    const document = await Document.findById(documentId);

    if (!document) {
      return res.status(404).json({
        message: "Document not found.",
      });
    }

    const questions = await Question.find({
      documentId,
    }).sort({
      createdAt: 1,
    });

    return res.status(200).json({
      vivaLanguage: document.vivaLanguage || "Auto Detect",
      questions,
    });
  } catch (error) {
    console.error("Fetch Questions Error:", error);

    return res.status(500).json({
      message: "Failed to fetch questions.",
      error: error.message,
    });
  }
});

module.exports = router;