// Timers in a worker keep ticking when the main thread is throttled.
let id: ReturnType<typeof setInterval> | undefined;

self.onmessage = (e: MessageEvent<'start' | 'stop'>) => {
  clearInterval(id);
  if (e.data === 'start') id = setInterval(() => self.postMessage('tick'), 25);
};
