/**
 * XSUS AI — authenticated private chat orchestration.
 * Authorization precedes generation. Never pass a browser conversation ID
 * to AI Core memory. Reply persistence is optional and fails closed.
 */
import { validatePrivateChatRequest } from "./private-chat-persistence-contract.js";
import { createPrivateChatAuthorization } from "./private-chat-authorization.js";
import { selectScopedMemoryHistory, MAX_PRIVATE_MEMORY_HISTORY } from "../core/memory-intelligence.js";

export function createPrivateChatHandler({
  supabaseUrl, supabaseKey, fetchImpl, authorize, generate, writer, futureGenerate, graphGenerate, contextualHistoryEnabled = false
} = {}) {
  const auth = authorize || createPrivateChatAuthorization({
    supabaseUrl, supabaseKey, fetchImpl
  });
  return async function handle({ authorization, body }) {
    let input;
    try {
      input = validatePrivateChatRequest(body);
    } catch {
      return { status: 400, data: { error: "Invalid private chat request." } };
    }
    if (!authorization) {
      return { status: 401, data: { error: "Authentication required." } };
    }
    let userId, token;
    try {
      ({ userId, token } = await auth.verifyUser(authorization));
      await auth.verifyConversation({ userId, token, conversationId: input.conversationId });
      await auth.verifyUserMessage({ userId, token, conversationId: input.conversationId,
        operationId: input.operationId, content: input.query });
    } catch {
      return { status: 403, data: { error: "Private conversation access denied." } };
    }
    if (typeof generate !== "function" || typeof writer?.save !== "function") {
      return { status: 501, data: { error: "Private reply persistence is not enabled." } };
    }
    try {
      // Only pass the validated query and optional server-verified history to AI Core.
      // Never pass a browser conversation ID or browser-supplied messages.
      const futureResult = typeof futureGenerate === 'function'
        ? await futureGenerate({ query: input.query, token,
          getPrevious: typeof auth.readPreviousUserText === 'function'
            ? () => auth.readPreviousUserText({ token, userId, conversationId: input.conversationId, operationId: input.operationId })
            : undefined,
          getHistory: typeof auth.readRecentUserTexts === 'function'
            ? () => auth.readRecentUserTexts({ token, userId, conversationId: input.conversationId, operationId: input.operationId })
            : undefined }) : null;
      let result = futureResult;
      if (result == null) {
        let messages;
        if (contextualHistoryEnabled) {
          const extended = typeof auth.readMemoryUserTexts === "function";
          const read = extended ? auth.readMemoryUserTexts : auth.readRecentUserTexts;
          if (typeof read !== "function") throw new Error("Scoped context reader unavailable.");
          const texts = await read({ token, userId, conversationId: input.conversationId, operationId: input.operationId });
          if (!Array.isArray(texts) || texts.length > (extended ? MAX_PRIVATE_MEMORY_HISTORY : 6) || texts.some(text => typeof text !== "string" || !text.trim() || text.length > 8000)) throw new Error("Invalid scoped context.");
          messages = extended ? selectScopedMemoryHistory({query: input.query, texts}) : texts.slice().reverse().map(content => ({role: "user", content}));
        }
        if (typeof graphGenerate === "function") {
          result = await graphGenerate({query: input.query, messages, userId, token, conversationId: input.conversationId});
        }
        if (result == null) result = await generate({query: input.query, ...(messages ? {messages} : {})});
      }
      if (!result || typeof result.answer !== "string" || !result.answer.trim() || result.error) {
        return { status: 422, data: { error: "AI response unavailable." } };
      }
      // Re-check ownership and the persisted user operation before a privileged write.
      await auth.verifyConversation({ userId, token, conversationId: input.conversationId });
      await auth.verifyUserMessage({ userId, token, conversationId: input.conversationId,
        operationId: input.operationId, content: input.query });
      const saved = await writer.save({
        userId, conversationId: input.conversationId,
        operationId: input.operationId, answer: result.answer
      });
      if (!saved || typeof saved.content !== "string" || !saved.content.trim()) {
        throw new Error("Invalid persistence result.");
      }
      return { status: 200, data: { answer: saved.content, conversationId: input.conversationId,
        operationId: input.operationId, persisted: true } };
    } catch {
      return { status: 503, data: { error: "Private reply could not be safely saved." } };
    }
  };
}
