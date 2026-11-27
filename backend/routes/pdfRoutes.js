const express = require("express");
const multer = require("multer");
const fs = require("fs");
const { PDFParse } = require("pdf-parse");

const chunkText =
    require("../utils/textChunker");

const Document =
    require("../models/Document");

const {
    generateEmbedding
} = require("../services/embeddingService");


const router =
    express.Router();


// =====================================================
// MULTER STORAGE
// =====================================================

const storage =
    multer.diskStorage({

        destination: (req, file, cb) => {

            cb(
                null,
                "uploads/"
            );

        },

        filename: (req, file, cb) => {

            cb(
                null,
                Date.now() +
                "-" +
                file.originalname
            );

        }

    });


const upload =
    multer({

        storage: storage,

        fileFilter:
            (req, file, cb) => {

                if (
                    file.mimetype ===
                    "application/pdf"
                ) {

                    cb(
                        null,
                        true
                    );

                } else {

                    cb(
                        new Error(
                            "Only PDF files are allowed"
                        )
                    );

                }

            }

    });


// =====================================================
// PDF UPLOAD
// =====================================================

router.post(
    "/upload",
    upload.single("pdf"),

    async (req, res) => {

        try {

            // =================================================
            // CHECK FILE
            // =================================================

            if (!req.file) {

                return res.status(400).json({

                    message:
                        "Please upload a PDF file"

                });

            }


            // =================================================
            // GET LANGUAGE
            // =================================================

            const selectedLanguage =
                req.body.vivaLanguage ||
                "Auto Detect";


            console.log("");
            console.log(
                "=========================================="
            );

            console.log(
                "LANGUAGE RECEIVED FROM FRONTEND:",
                req.body.vivaLanguage
            );

            console.log(
                "FINAL SELECTED LANGUAGE:",
                selectedLanguage
            );

            console.log(
                "=========================================="
            );


            // =================================================
            // VALIDATE LANGUAGE
            // =================================================

            const validLanguages = [

                "Auto Detect",
                "English",
                "Hindi",
                "Hinglish"

            ];


            if (
                !validLanguages.includes(
                    selectedLanguage
                )
            ) {

                return res.status(400).json({

                    message:
                        "Invalid Viva language selected"

                });

            }


            console.log(
                "PDF received:",
                req.file.originalname
            );

            console.log(
                "Selected Viva Language:",
                selectedLanguage
            );


            // =================================================
            // READ PDF
            // =================================================

            const dataBuffer =
                fs.readFileSync(
                    req.file.path
                );


            // =================================================
            // PDF PARSER
            // =================================================

            const parser =
                new PDFParse({

                    data:
                        dataBuffer

                });


            const result =
                await parser.getText();


            console.log(
                "PDF text extracted successfully"
            );

            console.log(
                "Pages:",
                result.total
            );

            console.log(
                "Text length:",
                result.text.length
            );


            // =================================================
            // CHUNK TEXT
            // =================================================

            const rawChunks =
                chunkText(
                    result.text,
                    1000,
                    200
                );


            console.log(
                "Total chunks:",
                rawChunks.length
            );


            // =================================================
            // GENERATE EMBEDDINGS
            // =================================================

            const chunks = [];


            for (
                const chunk
                of rawChunks
            ) {

                console.log(
                    "Generating embedding for chunk..."
                );


                const embedding =
                    await generateEmbedding(
                        chunk
                    );


                chunks.push({

                    text:
                        chunk,

                    embedding:
                        embedding

                });

            }


            console.log(
                "All chunk embeddings generated"
            );


            // =================================================
            // SAVE DOCUMENT
            // =================================================

            const document =
                await Document.create({

                    fileName:
                        req.file.originalname,

                    filePath:
                        req.file.path,

                    pages:
                        result.total,

                    originalText:
                        result.text,

                    // IMPORTANT
                    vivaLanguage:
                        selectedLanguage,

                    chunks:
                        chunks

                });


            console.log(
                "Document saved in MongoDB:",
                document._id
            );


            console.log(
                "Language saved in MongoDB:",
                document.vivaLanguage
            );


            // =================================================
            // DESTROY PARSER
            // =================================================

            await parser.destroy();


            // =================================================
            // RESPONSE
            // =================================================

            res.status(200).json({

                message:
                    "PDF uploaded, processed and saved successfully",

                documentId:
                    document._id,

                fileName:
                    document.fileName,

                pages:
                    document.pages,

                textLength:
                    document.originalText.length,

                totalChunks:
                    document.chunks.length,

                vivaLanguage:
                    document.vivaLanguage

            });


        } catch (error) {

            console.error(
                "PDF Processing Error:",
                error
            );


            res.status(500).json({

                message:
                    "PDF processing failed",

                error:
                    error.message

            });

        }

    }
);


module.exports =
    router;