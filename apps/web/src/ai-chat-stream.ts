import type { AiChatEvent } from './api';

export async function readAiChat(
  response: Response,
  signal: AbortSignal,
  receive: (event: AiChatEvent) => void,
) {
  if (!response.body || !response.headers.get('content-type')?.startsWith('text/event-stream'))
    throw new Error('AI_STREAM_UNAVAILABLE');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const frame = buffer.slice(0, boundary.index).split(/\r?\n/);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const event = frame
          .find((line) => line.startsWith('event:'))
          ?.slice(6)
          .trim();
        const data = frame
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart())
          .join('\n');
        if (event && data) {
          const message = { event, data: JSON.parse(data) } as AiChatEvent;
          receive(message);
          finished ||= message.event === 'done' || message.event === 'error';
        }
      }
      if (done) break;
    }
    if (!finished && !signal.aborted) throw new Error('AI_STREAM_INTERRUPTED');
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
