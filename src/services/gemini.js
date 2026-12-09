const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').trim().replace(/\/+$/, '');
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

let chatHistory = [];

export const initializeGemini = async () => {
  chatHistory = [];
  return chatHistory;
};

export const sendMessageToGemini = async (message) => {
  const trimmedMessage = typeof message === 'string' ? message.trim() : '';
  if (!trimmedMessage) {
    return "⚠️ Please enter a message.";
  }

  try {
    const response = await fetch(`${API_URL}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: trimmedMessage,
        history: chatHistory,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 404 && !data.error) {
        throw new Error(`Chat endpoint not found (404) at ${API_URL}/chat. Make sure the updated backend server is running/deployed.`);
      }
      throw new Error(data.error || `Server returned status ${response.status}`);
    }

    const reply = data.reply;
    if (!reply) {
      throw new Error('Empty response from chatbot server.');
    }

    chatHistory = [
      ...chatHistory,
      { role: 'user', text: trimmedMessage },
      { role: 'model', text: reply },
    ].slice(-20);

    return reply;
  } catch (error) {
    console.error("Error sending message to chatbot:", error);
    return `⚠️ Error: ${error.message || "Unable to reach chatbot server."}`;
  }
};
