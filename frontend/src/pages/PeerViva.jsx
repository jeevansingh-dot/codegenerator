import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";

const API_BASE_URL = "https://codegenerator-ji1l.onrender.com";

function PeerViva() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const documentId = searchParams.get("documentId");

    const [mode, setMode] = useState("create");
    const [studentName, setStudentName] = useState("");
    const [roomId, setRoomId] = useState("");
    const [createdRoom, setCreatedRoom] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    // Read the settings saved by Upload.jsx.
    function getSavedSettings() {
        const defaults = {
            questionType: "MCQ",
            questionCount: 8,
            language: "English"
        };

        if (!documentId) return defaults;

        try {
            const saved = localStorage.getItem(
                `vivaSettings_${documentId}`
            );

            if (!saved) return defaults;

            const parsed = JSON.parse(saved);

            const validTypes = [
                "MCQ",
                "Short Questions",
                "Long Questions",
                "Mixed Questions"
            ];

            const count = Number(parsed.questionCount);

            return {
                questionType: validTypes.includes(parsed.questionType)
                    ? parsed.questionType
                    : defaults.questionType,

                questionCount:
                    Number.isInteger(count) && count >= 1 && count <= 50
                        ? count
                        : defaults.questionCount,

                language:
                    parsed.language || defaults.language
            };
        } catch (err) {
            console.error("Could not read saved viva settings:", err);
            return defaults;
        }
    }

    const settings = getSavedSettings();

    async function handleCreateRoom() {
        setError("");
        setMessage("");
        setCreatedRoom(null);

        if (!documentId) {
            setError(
                "Document ID missing. Please open Peer Viva from your generated questions page."
            );
            return;
        }

        if (!studentName.trim()) {
            setError("Please enter your name.");
            return;
        }

        setLoading(true);

        try {
            const response = await axios.post(
                `${API_BASE_URL}/api/peer-viva/create`,
                {
                    documentId,
                    hostStudent: studentName.trim(),
                    questionType: settings.questionType,
                    questionCount: settings.questionCount,
                    vivaLanguage: settings.language
                }
            );

            setCreatedRoom(response.data);
            setRoomId(response.data.roomId);
            setMessage("Peer Viva room created successfully!");
        } catch (err) {
            console.error("Create room error:", err);

            setError(
                err.response?.data?.message ||
                "Could not create room. Please try again."
            );
        } finally {
            setLoading(false);
        }
    }

    async function handleJoinRoom() {
        setError("");
        setMessage("");

        if (!studentName.trim()) {
            setError("Please enter your name.");
            return;
        }

        if (!roomId.trim()) {
            setError("Please enter the room ID.");
            return;
        }

        setLoading(true);

        try {
            const response = await axios.post(
                `${API_BASE_URL}/api/peer-viva/join`,
                {
                    roomId: roomId.trim().toUpperCase(),
                    examinerStudent: studentName.trim()
                }
            );

            const finalRoomId =
                response.data.roomId || roomId.trim().toUpperCase();

            navigate(
                `/peer-viva-room/${encodeURIComponent(finalRoomId)}`
            );
        } catch (err) {
            console.error("Join room error:", err);

            setError(
                err.response?.data?.message ||
                "Could not join room. Check the room ID and try again."
            );
        } finally {
            setLoading(false);
        }
    }

    async function copyRoomId() {
        if (!createdRoom?.roomId) return;

        try {
            await navigator.clipboard.writeText(createdRoom.roomId);
            setMessage("Room ID copied! Share it with your friend.");
        } catch (err) {
            setMessage(
                `Your room ID is ${createdRoom.roomId}. Copy it manually.`
            );
        }
    }

    function enterCreatedRoom() {
        if (!createdRoom?.roomId) return;

        navigate(
            `/peer-viva-room/${encodeURIComponent(createdRoom.roomId)}`
        );
    }

    return (
        <div className="peer-viva-page">
            <style>{`
                * {
                    box-sizing: border-box;
                }

                .peer-viva-page {
                    min-height: 100vh;
                    padding: 35px 18px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background:
                        radial-gradient(circle at top left, #dbeafe, transparent 40%),
                        linear-gradient(135deg, #f8fafc, #eef2ff);
                    font-family: Arial, sans-serif;
                    color: #172033;
                }

                .peer-viva-card {
                    width: 100%;
                    max-width: 520px;
                    padding: 30px;
                    border-radius: 22px;
                    background: #ffffff;
                    box-shadow: 0 15px 45px rgba(15, 23, 42, 0.12);
                }

                .peer-viva-heading {
                    margin: 0 0 8px;
                    text-align: center;
                    font-size: 29px;
                    font-weight: 800;
                }

                .peer-viva-subtitle {
                    margin: 0 0 25px;
                    text-align: center;
                    color: #64748b;
                    line-height: 1.6;
                }

                .peer-viva-tabs {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 10px;
                    margin-bottom: 25px;
                }

                .peer-viva-tab {
                    padding: 13px;
                    border: 1px solid #dbe3ef;
                    border-radius: 11px;
                    background: #f8fafc;
                    color: #334155;
                    cursor: pointer;
                    font-weight: 700;
                }

                .peer-viva-tab.active {
                    background: #2563eb;
                    color: white;
                    border-color: #2563eb;
                }

                .peer-viva-label {
                    display: block;
                    margin-bottom: 8px;
                    font-size: 14px;
                    font-weight: 700;
                }

                .peer-viva-input {
                    display: block;
                    width: 100%;
                    padding: 13px 14px;
                    margin-bottom: 20px;
                    border: 1px solid #cbd5e1;
                    border-radius: 10px;
                    outline: none;
                    font-size: 15px;
                    background: white;
                }

                .peer-viva-input:focus {
                    border-color: #2563eb;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
                }

                .peer-viva-settings {
                    padding: 15px;
                    margin: 0 0 20px;
                    border: 1px solid #dbeafe;
                    border-radius: 12px;
                    background: #eff6ff;
                }

                .peer-viva-settings h3 {
                    margin: 0 0 10px;
                    font-size: 15px;
                }

                .peer-viva-settings p {
                    margin: 7px 0;
                    font-size: 14px;
                    color: #334155;
                }

                .peer-viva-button {
                    width: 100%;
                    padding: 14px;
                    border: none;
                    border-radius: 11px;
                    background: #2563eb;
                    color: white;
                    font-size: 15px;
                    font-weight: 700;
                    cursor: pointer;
                    transition: background 0.2s;
                }

                .peer-viva-button:hover {
                    background: #1d4ed8;
                }

                .peer-viva-button:disabled {
                    opacity: 0.65;
                    cursor: not-allowed;
                }

                .peer-viva-secondary {
                    margin-top: 10px;
                    background: #0f172a;
                }

                .peer-viva-secondary:hover {
                    background: #1e293b;
                }

                .peer-viva-message {
                    padding: 12px;
                    margin: 15px 0;
                    border-radius: 9px;
                    overflow-wrap: anywhere;
                    font-size: 14px;
                }

                .peer-viva-success {
                    color: #166534;
                    background: #dcfce7;
                }

                .peer-viva-error {
                    color: #991b1b;
                    background: #fee2e2;
                }

                .peer-viva-room {
                    margin-top: 18px;
                    padding: 18px;
                    border: 1px dashed #93c5fd;
                    border-radius: 13px;
                    background: #f8fbff;
                    text-align: center;
                }

                .peer-viva-room-code {
                    margin: 12px 0;
                    font-size: 31px;
                    font-weight: 800;
                    letter-spacing: 5px;
                    color: #1d4ed8;
                    overflow-wrap: anywhere;
                }

                @media (max-width: 480px) {
                    .peer-viva-card {
                        padding: 22px 17px;
                    }

                    .peer-viva-heading {
                        font-size: 25px;
                    }
                }
            `}</style>

            <div className="peer-viva-card">
                <h1 className="peer-viva-heading">Peer Viva</h1>

                <p className="peer-viva-subtitle">
                    Practice with a friend, evaluate answers with AI,
                    and compare your performance.
                </p>

                <div className="peer-viva-tabs">
                    <button
                        type="button"
                        className={`peer-viva-tab ${
                            mode === "create" ? "active" : ""
                        }`}
                        onClick={() => {
                            setMode("create");
                            setError("");
                            setMessage("");
                        }}
                    >
                        Create Room
                    </button>

                    <button
                        type="button"
                        className={`peer-viva-tab ${
                            mode === "join" ? "active" : ""
                        }`}
                        onClick={() => {
                            setMode("join");
                            setError("");
                            setMessage("");
                        }}
                    >
                        Join Room
                    </button>
                </div>

                <label className="peer-viva-label" htmlFor="studentName">
                    Your Name
                </label>

                <input
                    id="studentName"
                    className="peer-viva-input"
                    type="text"
                    placeholder="Enter your name"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                />

                {mode === "create" && (
                    <>
                        <div className="peer-viva-settings">
                            <h3>Selected Viva Settings</h3>

                            <p>
                                <strong>Question type:</strong>{" "}
                                {settings.questionType}
                            </p>

                            <p>
                                <strong>Question count:</strong>{" "}
                                {settings.questionCount}
                            </p>

                            <p>
                                <strong>Language:</strong>{" "}
                                {settings.language}
                            </p>
                        </div>

                        <button
                            type="button"
                            className="peer-viva-button"
                            onClick={handleCreateRoom}
                            disabled={loading}
                        >
                            {loading ? "Creating Room..." : "Create Peer Viva Room"}
                        </button>

                        {createdRoom?.roomId && (
                            <div className="peer-viva-room">
                                <h3>Room Created Successfully!</h3>

                                <p>Share this ID with your friend.</p>

                                <div className="peer-viva-room-code">
                                    {createdRoom.roomId}
                                </div>

                                <button
                                    type="button"
                                    className="peer-viva-button"
                                    onClick={copyRoomId}
                                >
                                    Copy Room ID
                                </button>

                                <button
                                    type="button"
                                    className="peer-viva-button peer-viva-secondary"
                                    onClick={enterCreatedRoom}
                                >
                                    Enter Room
                                </button>
                            </div>
                        )}
                    </>
                )}

                {mode === "join" && (
                    <>
                        <label className="peer-viva-label" htmlFor="roomId">
                            Room ID
                        </label>

                        <input
                            id="roomId"
                            className="peer-viva-input"
                            type="text"
                            placeholder="Enter your friend's room ID"
                            value={roomId}
                            onChange={(e) =>
                                setRoomId(e.target.value.toUpperCase())
                            }
                        />

                        <button
                            type="button"
                            className="peer-viva-button"
                            onClick={handleJoinRoom}
                            disabled={loading}
                        >
                            {loading ? "Joining Room..." : "Join Peer Viva Room"}
                        </button>
                    </>
                )}

                {message && (
                    <div className="peer-viva-message peer-viva-success">
                        {message}
                    </div>
                )}

                {error && (
                    <div className="peer-viva-message peer-viva-error">
                        {error}
                    </div>
                )}
            </div>
        </div>
    );
}

export default PeerViva;