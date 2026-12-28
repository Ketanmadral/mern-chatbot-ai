export async function fetchConversations() {
  const response = await fetch('/api/conversations');
  if (!response.ok) return { conversations: [], dbConnected: false };
  return response.json();
}

export async function removeConversation(id) {
  await fetch(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function sendChatMessage({ message, history, conversationId, mode }) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history, conversationId, mode }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}
