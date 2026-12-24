/** Hands jobs to a few workers. Each worker does one job at a time, and answers come back to whoever asked. */
export function share(workers, job) {
  const free = [...workers], line = [];
  const next = () => { while (free.length && line.length) { const w = free.pop(), { args, ok, no } = line.shift(); job(w, ...args).then(ok, no).finally(() => { free.push(w); next(); }); } };
  return (...args) => new Promise((ok, no) => { line.push({ args, ok, no }); next(); });
}
