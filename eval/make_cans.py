"""Renders test cans: a flat label with known text, wrapped on a cylinder and filmed by a simulated hand-held phone.
Every product and pharmacy here is invented. Usage: python eval/make_cans.py OUTDIR [count] [first]
Cans 0-23 were used while the unroller was being written. Cans from 24 on carry other texts, typefaces and colors and are only for the final test."""
import sys, os, json, math, subprocess
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

F = "C:/Windows/Fonts/"
FACES = [("arial.ttf", "arialbd.ttf"), ("verdana.ttf", "verdanab.ttf"), ("georgia.ttf", "georgiab.ttf"), ("tahoma.ttf", "tahomabd.ttf")]
FOOD = [
 ("Harbor Lane", "Tomato Soup", ["INGREDIENTS: Tomato puree, water, wheat flour, sugar,", "salt, cream (milk), soybean oil, onion powder, basil.", "CONTAINS: MILK, WHEAT, SOY.", "Stir in one can of water. Heat over medium heat until", "hot, about 5 minutes. Do not boil."]),
 ("Old Mill", "Red Kidney Beans", ["INGREDIENTS: Kidney beans, water, salt, calcium chloride.", "Drain and rinse before use to lower the sodium by 40%.", "Once opened, store in a glass jar in the refrigerator", "and use within 3 days. Packed in Ohio."]),
 ("Bright Creek", "Peanut Sauce", ["INGREDIENTS: Water, peanuts, sugar, soy sauce (soybeans,", "wheat), rice vinegar, garlic, chili, sesame oil.", "CONTAINS: PEANUTS, SOY, WHEAT, SESAME.", "Shake well. Refrigerate after opening. Best used", "within 21 days."]),
 ("Fern & Field", "Coconut Milk", ["INGREDIENTS: Coconut extract, water, guar gum.", "Shake before opening. If the cream has set, stand the", "can in warm water for 10 minutes.", "CONTAINS: TREE NUTS (COCONUT)."]),
]
PILL = [
 ("Lakeside Pharmacy", "AMOXICILLIN 500 MG", ["Take 1 capsule by mouth three times a day for 10 days.", "Finish all of this medicine unless your doctor tells you", "to stop. Take with a full glass of water.", "Qty 30   Refills 0   Discard after 06/14/2027"]),
 ("Corner Drug", "METFORMIN 850 MG", ["Take 1 tablet by mouth twice a day with meals.", "Do not crush or chew. Avoid alcohol while you take this.", "Call your doctor if you feel weak or short of breath.", "Qty 60   Refills 3   Discard after 02/28/2027"]),
 ("Maple Street Rx", "LISINOPRIL 10 MG", ["Take 1 tablet by mouth once a day in the morning.", "May cause dizziness. Stand up slowly. Do not take if", "you are pregnant. Do not use salt substitutes.", "Qty 90   Refills 1   Discard after 11/05/2027"]),
 ("Prairie Pharmacy", "PREDNISONE 5 MG", ["Take 4 tablets on day 1, then 3 tablets on day 2, then 2", "tablets on day 3, then 1 tablet on day 4. Take with food.", "Do not stop early without asking your doctor.", "Qty 10   Refills 0   Discard after 08/30/2027"]),
]
INKS = [((250, 248, 240), (24, 24, 28)), ((255, 255, 255), (10, 30, 70)), ((178, 34, 40), (255, 250, 240)), ((246, 214, 92), (30, 24, 20)), ((28, 74, 58), (244, 246, 236)), ((222, 232, 240), (20, 20, 40))]
FACES2 = [("times.ttf", "timesbd.ttf"), ("calibri.ttf", "calibrib.ttf"), ("trebuc.ttf", "trebucbd.ttf"), ("segoeui.ttf", "segoeuib.ttf")]
FOOD2 = [
 ("Willow Bend", "Chicken Broth", ["INGREDIENTS: Chicken stock, sea salt, cane sugar, yeast", "extract, celery seed, natural flavor.", "CONTAINS: CELERY. Made on shared lines with milk.", "Do not heat in the can. Pour into a pan and warm", "slowly for 4 minutes."]),
 ("Cedar Point", "Pinto Beans", ["INGREDIENTS: Pinto beans, water, onion, jalapeno, salt.", "Naturally gluten free. 7 grams of fiber per serving.", "Move leftovers to a covered bowl, chill, and eat", "within 4 days. Packed in Oregon."]),
 ("Stone Bridge", "Almond Butter", ["INGREDIENTS: Roasted almonds, palm oil, honey, salt.", "CONTAINS: TREE NUTS (ALMOND). May contain peanuts.", "Oil will rise to the top. Stir before each use.", "Not for infants under 12 months."]),
 ("Garden Row", "Baby Formula", ["INGREDIENTS: Nonfat milk, lactose, vegetable oils, whey.", "Mix 1 level scoop with 2 ounces of boiled, cooled water.", "Never use a microwave. Throw away what is left in the", "bottle after 1 hour. CONTAINS: MILK, SOY."]),
]
PILL2 = [
 ("Hilltop Pharmacy", "WARFARIN 2.5 MG", ["Take 1 tablet by mouth every evening at the same time.", "Do not take aspirin or ibuprofen with this medicine.", "Report any unusual bleeding or bruising right away.", "Qty 30   Refills 2   Discard after 09/12/2027"]),
 ("Union Drug", "CEPHALEXIN 250 MG", ["Take 2 capsules by mouth every 6 hours for 7 days.", "Tell your pharmacist if you are allergic to penicillin.", "Keep taking it even if you feel better.", "Qty 56   Refills 0   Discard after 04/03/2027"]),
 ("Riverside Rx", "LEVOTHYROXINE 75 MCG", ["Take 1 tablet on an empty stomach, 60 minutes before", "breakfast. Wait 4 hours before you take calcium or iron.", "Do not change brands without asking.", "Qty 90   Refills 3   Discard after 12/19/2027"]),
 ("Oak Avenue Rx", "TRAMADOL 50 MG", ["Take 1 tablet every 8 hours only if you need it for pain.", "No more than 3 tablets in 24 hours. Do not drive.", "This medicine can be habit forming.", "Qty 20   Refills 0   Discard after 07/08/2027"]),
]
INKS2 = [((236, 230, 214), (60, 26, 22)), ((30, 52, 96), (250, 246, 232)), ((255, 255, 255), (0, 0, 0)), ((236, 138, 52), (34, 20, 12)), ((70, 40, 84), (250, 240, 246)), ((206, 224, 196), (18, 46, 30))]
S = 382  # label pixels per radian

def label(i):
    pill = i % 2 == 1; food, pills, faces, inks = (FOOD, PILL, FACES, INKS) if i < 24 else (FOOD2, PILL2, FACES2, INKS2)
    brand, name, lines = (pills if pill else food)[(i // 2) % 4]
    reg, bold = faces[(i // 3) % 4]
    ground, ink = inks[0] if pill and i % 4 == 1 else inks[i % 6]
    w, h = round(2 * math.pi * S), 560 if pill else 640
    im = Image.new("RGB", (w, h), ground); d = ImageDraw.Draw(im)
    size = [30, 27, 24][i % 3]
    f = ImageFont.truetype(F + reg, size); fb = ImageFont.truetype(F + bold, size * 2); fm = ImageFont.truetype(F + bold, int(size * 1.4))
    d.text((90, 60), brand, font=fm, fill=ink); d.text((90, 60 + size * 2), name, font=fb, fill=ink)
    d.rectangle((90, 60 + size * 5, 90 + 420, 60 + size * 5 + 6), fill=ink)
    rng = np.random.default_rng(i)
    for k in range(14):  # a plain drawing on the front, so the label is not only text
        x, y, r = 130 + rng.integers(0, 340), 330 + rng.integers(0, 150), 14 + rng.integers(0, 26)
        d.ellipse((x - r, y - r, x + r, y + r), outline=ink, width=3)
    x0 = 1010; y = 90
    for t in lines: d.text((x0, y), t, font=f, fill=ink); y += int(size * 1.75)
    span = max(d.textlength(t, font=f) for t in lines)
    x = x0
    while x < x0 + 520:
        b = int(rng.integers(3, 10)); d.rectangle((x, y + 40, x + b, y + 130), fill=ink); x += b + int(rng.integers(3, 10))
    if pill:  # the little warning stickers a pharmacist adds at the side
        for k, t in enumerate(["TAKE WITH FOOD", "MAY CAUSE DROWSINESS"]): d.rectangle((1850, 90 + k * 150, 2190, 200 + k * 150), outline=ink, width=4); d.text((1870, 125 + k * 150), t, font=ImageFont.truetype(F + bold, 24), fill=ink)
    else:  # the nutrition panel
        d.rectangle((1860, 60, 2240, 560), outline=ink, width=4); d.text((1880, 75), "Nutrition Facts", font=ImageFont.truetype(F + bold, 40), fill=ink)
        for k, t in enumerate(["Serving size 1 cup (240 g)", f"Calories {90 + 10 * (i % 9)}", "Total Fat 2 g", f"Sodium {410 + 20 * (i % 7)} mg", "Total Carbohydrate 18 g", "Protein 3 g"]): d.text((1880, 140 + k * 66), t, font=ImageFont.truetype(F + reg, 25), fill=ink); d.line((1870, 185 + k * 66, 2230, 185 + k * 66), fill=ink, width=2)
    return np.array(im)[:, :, ::-1], dict(brand=brand, name=name, lines=lines, size=size, textArcDeg=round(math.degrees(span / S)), pill=pill)

def smooth(rng, n, amp, k=25):
    v = np.convolve(rng.normal(size=n + 4 * k), np.hanning(k), "same")[2 * k:2 * k + n]
    return amp * v / (np.abs(v).max() + 1e-6)

def render(job):
    cv2.setNumThreads(1)
    i, out = job
    rng = np.random.default_rng(100 + i)
    lab, truth = label(i); lh, lw = lab.shape[:2]
    W, H, fps, n = 900, 900, 15, 165
    d = float(rng.uniform(4.5, 8)); Rpx = float(rng.uniform(285, 325)); Fo = Rpx * math.sqrt(d * d - 1)
    cx0, y0 = W / 2 + rng.uniform(-18, 18), H / 2 + rng.uniform(-60, 60)
    speed = np.clip(1 + smooth(rng, n, 0.55), 0.25, None); theta = np.cumsum(speed); theta = theta / theta[-1] * math.radians(rng.uniform(395, 430)) + rng.uniform(0, 6.28)
    jx, jy, roll = smooth(rng, n, 9), smooth(rng, n, 6), smooth(rng, n, 1.0)
    glare = rng.uniform(-0.7, 0.7); gk = [0, 90, 150][i % 3]
    bg = cv2.GaussianBlur(rng.integers(60, 190, (H, W, 3)).astype(np.float32), (0, 0), 22); bg = (bg - bg.mean()) * 4 + 120
    path = os.path.join(out, f"can-{i:02d}.mp4")
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", path], stdin=subprocess.PIPE)
    # Only the block around the can is ray-traced; the background never changes, so it is painted once.
    noise = rng.normal(0, 5, (H + 64, W + 64, 3)).astype(np.float32)
    x0, x1 = max(0, int(W / 2 - Rpx - 45)), min(W, int(W / 2 + Rpx + 45))
    half = int((lh / 2 / S + 0.16) * Fo / (d - 1)) + 40
    r0, r1 = max(0, int(y0 - half)), min(H, int(y0 + half))
    ys, xs = np.mgrid[r0:r1, x0:x1].astype(np.float32)
    back = cv2.GaussianBlur(bg.astype(np.float32), (0, 0), 0.8); metal = np.float32(170)
    for t in range(n):
        a = math.radians(roll[t]); cx, cy = cx0 + jx[t], y0 + jy[t]
        X = (xs - cx) * math.cos(a) + (ys - cy) * math.sin(a); Y = -(xs - cx) * math.sin(a) + (ys - cy) * math.cos(a)
        u = X / Fo; q = u * d / np.sqrt(1 + u * u); hit = np.abs(q) < 0.999
        phi = (np.arcsin(np.clip(q, -1, 1)) - np.arctan(u)).astype(np.float32); cos = np.cos(phi); h = Y * (d - cos) / Fo
        mx = ((phi + theta[t]) * S) % lw; my = h * S + lh / 2
        inlab = hit & (my >= 0) & (my < lh - 1); incan = hit & (np.abs(h) < lh / 2 / S + 0.16)
        img = cv2.remap(lab, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP).astype(np.float32)
        c = np.where(inlab[..., None], img, metal) * (0.45 + 0.6 * cos)[..., None]
        if gk: c += (gk * np.exp(-((phi - glare) / 0.09) ** 2))[..., None]
        f = back.copy(); f[r0:r1, x0:x1] = cv2.GaussianBlur(np.where(incan[..., None], c, bg[r0:r1, x0:x1]).astype(np.float32), (0, 0), 0.8)
        ox, oy = rng.integers(0, 64, 2); f += noise[oy:oy + H, ox:ox + W]
        ff.stdin.write(np.clip(f, 0, 255).astype(np.uint8).tobytes())
    ff.stdin.close(); ff.wait()
    cv2.imwrite(os.path.join(out, f"can-{i:02d}-flat.png"), lab)
    truth.update(id=f"can-{i:02d}", turnDeg=round(math.degrees(theta[-1] - theta[0])), distance=round(d, 2), radiusPx=round(Rpx, 1), glare=gk)
    return truth

if __name__ == "__main__":
    out = sys.argv[1]; count = int(sys.argv[2]) if len(sys.argv) > 2 else 24; first = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    os.makedirs(out, exist_ok=True)
    with ProcessPoolExecutor(6) as ex: rows = list(ex.map(render, [(i, out) for i in range(first, first + count)]))
    json.dump(rows, open(os.path.join(out, "truth.json"), "w"), indent=1); print(len(rows), "cans")
