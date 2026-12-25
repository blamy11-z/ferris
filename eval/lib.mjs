import { spawnSync } from "node:child_process";
export function readVideo(path, { fps = 0, size = 900, turn = "", matrix = "" } = {}) {
  const probe = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:stream_side_data=rotation", "-of", "json", path]);
  const s = JSON.parse(probe.stdout).streams[0]; let W = s.width, H = s.height; if (Math.abs(s.side_data_list?.[0]?.rotation ?? 0) === 90) [W, H] = [H, W];
  if (turn) [W, H] = [H, W]; // turn: ffmpeg transpose, for things filmed lying on their side
  const k = Math.min(1, size / Math.max(W, H)), w = Math.round((W * k) / 2) * 2, h = Math.round((H * k) / 2) * 2;
  const vf = [turn, fps ? `fps=${fps}` : null, `scale=${w}:${h}${matrix ? `:in_color_matrix=${matrix}` : ""}`].filter(Boolean).join(",");
  const r = spawnSync("ffmpeg", ["-v", "error", "-threads", "1", "-i", path, "-vf", vf, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 3e9 });
  if (r.status) throw new Error(String(r.stderr)); const n = w * h * 4, frames = []; for (let o = 0; o + n <= r.stdout.length; o += n) frames.push(new Uint8Array(r.stdout.buffer, r.stdout.byteOffset + o, n));
  return { frames, W: w, H: h };
}
export function savePng(path, { data, width, height }) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-i", "-", "-frames:v", "1", path], { input: Buffer.from(data.buffer, data.byteOffset, data.byteLength) });
  if (r.status) throw new Error(String(r.stderr));
}
export function readPicture(path) { const s = JSON.parse(spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "json", path]).stdout).streams[0], r = spawnSync("ffmpeg", ["-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1e9 }); return { data: new Uint8Array(r.stdout), width: s.width, height: s.height }; }
