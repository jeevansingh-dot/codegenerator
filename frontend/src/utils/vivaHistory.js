const HISTORY_KEY = "vivaSessionHistory";

// Get all saved viva sessions
export function getVivaHistory() {
  try {
    const history = localStorage.getItem(HISTORY_KEY);

    if (!history) {
      return [];
    }

    const parsedHistory = JSON.parse(history);

    return Array.isArray(parsedHistory) ? parsedHistory : [];
  } catch (error) {
    console.error("Error reading viva history:", error);
    return [];
  }
}

// Save a completed viva session
export function saveVivaSession(session) {
  try {
    if (!session || typeof session !== "object") {
      throw new Error("Invalid viva session data");
    }

    const history = getVivaHistory();

    const newSession = {
      id:
        session.id ||
        `viva_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 8)}`,
      sessionType: session.sessionType || "AI Viva",
      documentId: session.documentId || "",
      fileName: session.fileName || "Untitled Document",
      score: Number(session.score) || 0,
      totalQuestions: Number(session.totalQuestions) || 0,
      attemptedQuestions: Number(session.attemptedQuestions) || 0,
      questionType: session.questionType || "Mixed Questions",
      completedAt: session.completedAt || new Date().toISOString(),
      ...session,
    };

    // Prevent duplicate entries when the same session is saved again
    const alreadyExists = history.some(
      (item) => item.id === newSession.id
    );

    if (alreadyExists) {
      return history;
    }

    const updatedHistory = [newSession, ...history];

    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(updatedHistory)
    );

    return updatedHistory;
  } catch (error) {
    console.error("Error saving viva session:", error);
    throw error;
  }
}

// Delete one session from history
export function deleteVivaSession(sessionId) {
  const updatedHistory = getVivaHistory().filter(
    (session) => session.id !== sessionId
  );

  localStorage.setItem(HISTORY_KEY, JSON.stringify(updatedHistory));

  return updatedHistory;
}

// Clear all saved history
export function clearVivaHistory() {
  localStorage.removeItem(HISTORY_KEY);
}