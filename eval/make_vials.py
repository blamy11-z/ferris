"""Renders test pill bottles: the hard case. The paper label stops short of a full circle, and through the gap you see
amber plastic, the pills and the blank back of the label, which travels the other way.
Bottles 0-11 were used while the cut was being written. Bottles from 12 on carry other texts, typefaces, sizes and colors and are only for the final test.
Every medicine, name and pharmacy is invented. Usage: python eval/make_vials.py OUTDIR [count] [first]"""
import sys, os, json, math, subprocess
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from make_cans import smooth, S, F

FACES = [("arial.ttf", "arialbd.ttf"), ("calibri.ttf", "calibrib.ttf"), ("verdana.ttf", "verdanab.ttf"), ("tahoma.ttf", "tahomabd.ttf")]
RX = [
 ("Alder Street Pharmacy", "JOAN WHITAKER", "SORVELIN 10 MG TABLET", ["TAKE 2 TABLETS BY MOUTH", "TWICE DAILY WITH FOOD"], ["MAY CAUSE DROWSINESS", "DO NOT TAKE WITH ASPIRIN", "DO NOT CRUSH OR CHEW"]),
 ("Bayview Drug", "MARCUS DELANEY", "TALOPRIL 25 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "EVERY MORNING"], ["AVOID GRAPEFRUIT JUICE", "MAY CAUSE DIZZINESS", "STAND UP SLOWLY"]),
 ("Summit Family Pharmacy", "RUTH CALLOWAY", "CEFADRINE 250 MG CAPSULE", ["TAKE 1 CAPSULE BY MOUTH", "EVERY 6 HOURS FOR 7 DAYS"], ["FINISH ALL MEDICATION", "TAKE WITH A FULL GLASS OF WATER", "KEEP OUT OF THE SUN"]),
 ("Third Avenue Rx", "WALTER NGUYEN", "METRIZOL 2.5 MG TABLET", ["TAKE 3 TABLETS BY MOUTH", "ONCE A WEEK ON MONDAY"], ["DO NOT DRINK ALCOHOL", "DO NOT TAKE EVERY DAY", "WASH HANDS AFTER USE"]),
 ("Lakeshore Pharmacy", "ELAINE PORTER", "DIFLOXAN 0.5 MG TABLET", ["TAKE 1 TABLET AT BEDTIME", "ONLY IF NEEDED FOR SLEEP"], ["DO NOT DRIVE", "MAY BE HABIT FORMING", "KEEP AWAY FROM CHILDREN"]),
 ("Cobb Hill Drug", "SAMUEL ORTIZ", "VERAPONE 80 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "THREE TIMES DAILY"], ["DO NOT STOP SUDDENLY", "TAKE WITH FOOD OR MILK", "CALL IF YOU FEEL FAINT"]),
]
FACES2 = [("times.ttf", "timesbd.ttf"), ("cour.ttf", "courbd.ttf"), ("trebuc.ttf", "trebucbd.ttf"), ("segoeui.ttf", "segoeuib.ttf")]
RX2 = [
 ("Pine Bluff Pharmacy", "DOLORES HAMMOND", "ZANTROLINE 5 MG TABLET", ["TAKE 1/2 TABLET BY MOUTH", "ONCE DAILY AT NOON"], ["DO NOT TAKE WITH ANTACIDS", "MAY DISCOLOR URINE", "SWALLOW WHOLE WITH WATER"]),
 ("Corner Apothecary", "LEON FITZGERALD", "BRENVAPIN 40 MG CAPSULE", ["TAKE 2 CAPSULES BY MOUTH", "BEFORE BREAKFAST"], ["KEEP IN THE REFRIGERATOR", "DO NOT OPEN THE CAPSULE", "LIMIT TIME IN SUNLIGHT"]),
 ("Mercer Street Drugs", "IRENE KOWALCHUK", "LOTESSAN 12.5 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "EVERY OTHER DAY"], ["AVOID SALT SUBSTITUTES", "RISE SLOWLY FROM BED", "CALL IF ANKLES SWELL"]),
 ("Red River Rx", "CLIFFORD BANKS", "OXAMERIDE 200 MG TABLET", ["TAKE 4 TABLETS ON DAY ONE", "THEN 1 TABLET DAILY"], ["FINISH EVERY TABLET", "TAKE ONE HOUR BEFORE MEALS", "MAY UPSET YOUR STOMACH"]),
 ("Harborview Pharmacy", "NADINE BEAUMONT", "TELMIRAX 0.25 MG TABLET", ["TAKE 1 TABLET UP TO TWICE", "DAILY IF NEEDED FOR PANIC"], ["DO NOT DRINK ALCOHOL", "DO NOT OPERATE MACHINES", "HABIT FORMING"]),
 ("Cedar Falls Drug", "ERNEST MCALLISTER", "WARFELLIN 7.5 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "AT 6 PM EVERY EVENING"], ["DO NOT TAKE IBUPROFEN", "KEEP YOUR BLOOD TEST DATES", "REPORT ANY BLEEDING"]),
]
STICK2 = [((255, 120, 160), (20, 20, 20)), ((20, 20, 20), (255, 255, 255)), ((250, 214, 40), (150, 20, 20)), ((255, 255, 255), (190, 20, 30)), ((0, 130, 140), (255, 255, 255))]
STICK = [((250, 214, 40), (20, 20, 20)), ((206, 40, 46), (255, 255, 255)), ((40, 92, 170), (255, 255, 255)), ((242, 140, 40), (20, 20, 20)), ((60, 140, 90), (255, 255, 255))]

# From bottle 36 on the print has the average sizes that Shrank and others (2007) measured on 85 pharmacy labels, on a
# bottle 1.5 inches wide: pharmacy 13.6 point, what to do 9.3, name of the medicine 8.9, warnings 6.5. The rest is 5.5.
RX3 = [
 ("Maple Grove Pharmacy", "RUTH ABERNATHY", "CARDOLEX 20 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "EVERY MORNING"], ["DO NOT USE WITH POTASSIUM", "MAY CAUSE DIZZINESS", "DRINK PLENTY OF WATER"]),
 ("Tillman Drug Store", "HAROLD PETTY", "NIFERAL 1.5 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "THREE TIMES A DAY"], ["TAKE ON AN EMPTY STOMACH", "AVOID ALCOHOL", "DO NOT SKIP DOSES"]),
 ("Elm Street Rx", "BEATRICE COLE", "AMOVILLIN 875 MG TABLET", ["TAKE 1 TABLET EVERY", "12 HOURS FOR 10 DAYS"], ["FINISH ALL OF THIS MEDICINE", "TAKE WITH FOOD", "MAY CAUSE LOOSE STOOLS"]),
 ("Prairie Pharmacy", "FRANK DELUCA", "GLYBORAL 2.5 MG TABLET", ["TAKE 2 TABLETS BY MOUTH", "BEFORE BREAKFAST"], ["CHECK YOUR BLOOD SUGAR", "LIMIT ALCOHOL", "CARRY SUGAR WITH YOU"]),
 ("Lakeside Apothecary", "MIRIAM STOKES", "PREDSOLAN 5 MG TABLET", ["TAKE 6 TABLETS ON DAY 1", "THEN 1 LESS EACH DAY"], ["TAKE WITH FOOD OR MILK", "DO NOT STOP SUDDENLY", "AVOID LIVE VACCINES"]),
 ("Union Square Drugs", "CALVIN REEVES", "ZOLPERIN 10 MG TABLET", ["TAKE 1/2 TABLET BY MOUTH", "AT BEDTIME AS NEEDED"], ["MAY CAUSE SLEEPINESS", "DO NOT DRIVE", "FEDERAL LAW PROHIBITS TRANSFER"]),
 ("Hillcrest Pharmacy", "NORMA JIMENEZ", "LEVOTHRIN 88 MCG TABLET", ["TAKE 1 TABLET BY MOUTH", "30 MINUTES BEFORE FOOD"], ["TAKE WITH WATER ONLY", "KEEP AWAY FROM MOISTURE", "SEPARATE FROM CALCIUM"]),
 ("Canal Street Drug", "OTIS WARREN", "METOPRIL 37.5 MG TABLET", ["TAKE 1 TABLET TWICE DAILY", "WITH OR AFTER A MEAL"], ["DO NOT CRUSH", "CALL IF PULSE IS UNDER 50", "MAY MASK LOW SUGAR"]),
]
FACES3 = [("segoeui.ttf", "segoeuib.ttf"), ("arial.ttf", "arialbd.ttf"), ("corbel.ttf", "corbelb.ttf"), ("times.ttf", "timesbd.ttf"), ("ARIALN.TTF", "ARIALNB.TTF"), ("Candara.ttf", "Candarab.ttf")]
# Bottles 60-83: other texts and typefaces. Bottles 36-59 had been read again after every change by then, so they no longer
# counted as a test. These did, once: 1,361 of 1,404 words. They also showed two faults, and both were mended.
RX4 = [
 ("Fairmont Pharmacy", "GLORIA HENSLEY", "BRISOVAN 4 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "ONCE DAILY WITH DINNER"], ["AVOID GRAPEFRUIT", "MAY CAUSE BLURRED VISION", "DO NOT TAKE WITH IRON"]),
 ("Dunmore Drug Co.", "EUGENE TRUJILLO", "KELMARIN 150 MG CAPSULE", ["TAKE 2 CAPSULES BY MOUTH", "EVERY 8 HOURS AS NEEDED"], ["DO NOT EXCEED 6 A DAY", "TAKE WITH PLENTY OF WATER", "MAY CAUSE HEADACHE"]),
 ("Oak Park Rx", "PATRICIA LOWERY", "DOVENTRIL 0.125 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "EVERY OTHER MORNING"], ["CHECK PULSE BEFORE USE", "DO NOT CHANGE BRANDS", "CALL IF YOU SEE HALOS"]),
 ("Southgate Pharmacy", "RAYMOND FISCHER", "PAXOLIDE 500 MG TABLET", ["TAKE 1 TABLET TWICE DAILY", "UNTIL ALL ARE GONE"], ["AVOID THE SUN", "TAKE 2 HOURS BEFORE ANTACIDS", "SHAKING HANDS: CALL US"]),
 ("Juniper Lane Drugs", "CONSTANCE BRIGGS", "HESTORAL 15 MG TABLET", ["TAKE 1/2 TABLET AT NOON", "AND 1 TABLET AT BEDTIME"], ["DO NOT DRINK ALCOHOL", "MAY IMPAIR DRIVING", "RETURN UNUSED TABLETS"]),
 ("Waterfront Rx", "LEROY MCKINNEY", "QUENDOPINE 7.5 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "ON TUESDAY AND FRIDAY"], ["NOT FOR DAILY USE", "KEEP YOUR LAB VISITS", "REPORT MOUTH SORES"]),
 ("Birchwood Apothecary", "SYLVIA NAVARRO", "ORVASTEN 60 MG TABLET", ["TAKE 3 TABLETS BY MOUTH", "IN ONE DOSE FOR 5 DAYS"], ["TAKE IN THE MORNING", "WITH FOOD", "MAY RAISE BLOOD SUGAR"]),
 ("Main and Fifth Drug", "ARNOLD PEMBERTON", "NUVEXTRIN 1,000 MCG TABLET", ["DISSOLVE 1 TABLET UNDER", "THE TONGUE EACH DAY"], ["DO NOT SWALLOW WHOLE", "KEEP TIGHTLY CLOSED", "STORE BELOW 77 DEGREES"]),
]
FACES4 = [("calibri.ttf", "calibrib.ttf"), ("GOTHIC.TTF", "GOTHICB.TTF"), ("trebuc.ttf", "trebucbd.ttf"), ("bahnschrift.ttf", "bahnschrift.ttf"), ("verdana.ttf", "verdanab.ttf"), ("arial.ttf", "arialbd.ttf")]
# Bottles 84-107, the third set that was meant to be the test: 1,361 of 1,389 words. In one typeface the 1 is a bare stroke, and
# "TAKE 1 TABLET" came out as "TAKE TABLET" without a warning. That was mended, so this set does not count either.
RX5 = [
 ("Westbrook Pharmacy", "HAZEL DRUMMOND", "TAMBRIOL 12 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "EVERY 12 HOURS"], ["AVOID COLD MEDICINES", "MAY CAUSE DRY MOUTH", "DO NOT CHEW"]),
 ("Five Points Drugs", "CLARENCE HOLT", "ZEMORAN 300 MG CAPSULE", ["TAKE 1 CAPSULE THREE", "TIMES A DAY WITH MILK"], ["DO NOT LIE DOWN AFTER USE", "CALL IF YOU GET A RASH", "KEEP DRY"]),
 ("Riverbend Rx", "MAXINE OSBORNE", "FELODART 2.5 MG TABLET", ["TAKE 1 TABLET IN THE", "MORNING, SWALLOW WHOLE"], ["AVOID GRAPEFRUIT JUICE", "ANKLES MAY SWELL", "DO NOT BREAK OR CRUSH"]),
 ("Garfield Drug", "VERNON SCHULTZ", "ALLUPRIN 100 MG TABLET", ["TAKE 2 TABLETS DAILY", "AFTER THE EVENING MEAL"], ["DRINK 8 GLASSES OF WATER", "STOP IF A RASH APPEARS", "LIMIT VITAMIN C"]),
 ("Stonegate Pharmacy", "BERNICE FALCONER", "CLOMAZINE 0.5 MG TABLET", ["TAKE 1/2 TABLET TWICE", "DAILY FOR 14 DAYS"], ["MAY CAUSE DROWSINESS", "NO ALCOHOL", "DO NOT STOP WITHOUT ADVICE"]),
 ("Harlan Avenue Rx", "CECIL WHITFIELD", "WARFENOL 6 MG TABLET", ["TAKE 1 TABLET AT 5 PM", "EVERY DAY EXCEPT SUNDAY"], ["NO ASPIRIN OR IBUPROFEN", "TELL YOUR DENTIST", "WATCH FOR BRUISES"]),
 ("Meadow Creek Drug", "LORRAINE PICKETT", "SULFADEX 800 MG TABLET", ["TAKE 1 TABLET EVERY", "6 HOURS UNTIL FINISHED"], ["STAY OUT OF THE SUN", "TAKE WITH A FULL GLASS", "FINISH ALL TABLETS"]),
 ("Tenth Street Pharmacy", "WENDELL ARCHER", "PRAMOSET 1.25 MG TABLET", ["TAKE 3 TABLETS AT ONCE", "ON THE FIRST OF THE MONTH"], ["SIT UP FOR 30 MINUTES", "PLAIN WATER ONLY", "NOT FOR DAILY USE"]),
]
FACES5 = [("FRABK.TTF", "FRADM.TTF"), ("LSANS.TTF", "LSANSD.TTF"), ("georgia.ttf", "georgiab.ttf"), ("ebrima.ttf", "ebrimabd.ttf"), ("GIL_____.TTF", "GILB____.TTF"), ("arial.ttf", "arialbd.ttf")]
# Bottles from 108 on: other texts and typefaces again. The unroller came through these well, the finished page did not: it stopped filming too early on one of them.
RX6 = [
 ("Lakeview Pharmacy", "IRENE CASTELLANO", "DORVASTIN 80 MG TABLET", ["TAKE 1 TABLET EVERY", "NIGHT AT 9 PM"], ["CALL IF MUSCLES ACHE", "NO GRAPEFRUIT", "KEEP IN THIS BOTTLE"]),
 ("Prairie Street Rx", "GILBERT NAKAMURA", "TEMAZOLE 7.5 MG CAPSULE", ["TAKE 1 OR 2 CAPSULES", "30 MINUTES BEFORE BED"], ["DO NOT DRIVE", "DO NOT MIX WITH ALCOHOL", "MAY BE HABIT FORMING"]),
 ("Old Mill Drugs", "ESTHER VALENTINE", "GLUCARIDE 850 MG TABLET", ["TAKE 1 TABLET WITH", "BREAKFAST AND 1 WITH DINNER"], ["CHECK BLOOD SUGAR DAILY", "DO NOT SKIP MEALS", "TAKE WITH FOOD"]),
 ("Union Square Pharmacy", "STANLEY BIRCH", "NITROVAL 0.4 MG TABLET", ["PUT 1 TABLET UNDER THE", "TONGUE FOR CHEST PAIN"], ["CALL 911 AFTER 3 TABLETS", "DO NOT SWALLOW", "KEEP IN GLASS BOTTLE"]),
 ("Cedar Point Drug", "RAMONA ESPINOZA", "MYCOFLEX 250 MG CAPSULE", ["TAKE 4 CAPSULES ON THE", "FIRST DAY, THEN 1 DAILY"], ["FINISH ALL OF THIS", "AVOID ANTACIDS", "MAY UPSET STOMACH"]),
 ("Broad Avenue Rx", "HERBERT LINDEN", "DIGOVAR 125 MCG TABLET", ["TAKE 1/2 TABLET EVERY", "OTHER MORNING"], ["CHECK PULSE FIRST", "CALL IF VISION TURNS YELLOW", "DO NOT CHANGE THE DOSE"]),
 ("Hollis Family Drug", "PRISCILLA WAINWRIGHT", "SERTAPINE 25 MG TABLET", ["TAKE 3 TABLETS DAILY", "FOR 10 DAYS, THEN 2 DAILY"], ["MAY TAKE 4 WEEKS TO WORK", "DO NOT STOP SUDDENLY", "USE CAUTION IN HEAT"]),
 ("Ninth and Vine Pharmacy", "ORVILLE STEADMAN", "ROPIDINE 1.5 MG TABLET", ["TAKE 2 TABLETS AT 8 AM", "AND 2 TABLETS AT 8 PM"], ["MAY CAUSE SUDDEN SLEEP", "STAND UP SLOWLY", "TAKE AT THE SAME TIME"]),
]
FACES6 = [("arial.ttf", "arialbd.ttf"), ("framd.ttf", "framd.ttf"), ("LeelawUI.ttf", "LeelaUIb.ttf"), ("malgun.ttf", "malgunbd.ttf"), ("BOOKOS.TTF", "BOOKOSB.TTF"), ("gadugi.ttf", "gadugib.ttf")]
# Bottles from 132 on: other texts and typefaces again. On the page Ferris took some of their yellow and red stickers for amber plastic, and wiped the stems of big letters.
RX7 = [
 ("Fairmount Pharmacy", "LUCILLE HARGROVE", "PROVASTAT 40 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "EVERY EVENING"], ["AVOID GRAPEFRUIT", "REPORT MUSCLE PAIN", "DO NOT TAKE IF PREGNANT"]),
 ("Canal Street Drugs", "DESMOND WHITFIELD", "ANTIVERTIN 12.5 MG TABLET", ["TAKE 1 TABLET EVERY 8", "HOURS IF YOU ARE DIZZY"], ["MAY MAKE YOU SLEEPY", "AVOID ALCOHOL", "DO NOT CLIMB LADDERS"]),
 ("Willow Creek Rx", "ANTOINETTE GRIER", "LEVOTHYREX 88 MCG TABLET", ["TAKE 1 TABLET 60 MINUTES", "BEFORE BREAKFAST"], ["TAKE WITH WATER ONLY", "NO CALCIUM FOR 4 HOURS", "DO NOT SWITCH BRANDS"]),
 ("Station Square Pharmacy", "RUPERT ALDANA", "METHOTRAX 2.5 MG TABLET", ["TAKE 6 TABLETS ONCE A", "WEEK, EVERY SUNDAY"], ["NEVER TAKE THIS DAILY", "AVOID ALCOHOL", "CALL IF YOU GET A FEVER"]),
 ("Kingsley Drug Store", "VIOLET SAMUELSON", "FUROSELIX 20 MG TABLET", ["TAKE 2 TABLETS AT 7 AM", "AND 1 TABLET AT 2 PM"], ["WEIGH YOURSELF DAILY", "EAT A BANANA EACH DAY", "STAND UP SLOWLY"]),
 ("Parkside Apothecary", "BERNARD OYELARAN", "COLCHIDINE 0.6 MG CAPSULE", ["TAKE 2 CAPSULES NOW, THEN", "1 CAPSULE AN HOUR LATER"], ["STOP IF YOU VOMIT", "NO MORE THAN 3 A DAY", "AVOID GRAPEFRUIT"]),
 ("Granite Falls Pharmacy", "HARRIET DUNMORE", "ALENDROMAX 70 MG TABLET", ["TAKE 1 TABLET EACH WEEK", "ON WEDNESDAY MORNING"], ["SIT UP FOR 30 MINUTES", "SWALLOW WHOLE", "DRINK A FULL GLASS OF WATER"]),
 ("Beacon Hill Drug", "THEODORE QUILL", "GABAPENTOL 300 MG CAPSULE", ["TAKE 1 CAPSULE 3 TIMES", "A DAY FOR NERVE PAIN"], ["DO NOT STOP SUDDENLY", "MAY CAUSE DIZZINESS", "ASK BEFORE DRIVING"]),
]
FACES7 = [("arial.ttf", "arialbd.ttf"), ("consola.ttf", "consolab.ttf"), ("msjh.ttc", "msjhbd.ttc"), ("CENSCBK.TTF", "SCHLBKB.TTF"), ("DUBAI-REGULAR.TTF", "DUBAI-BOLD.TTF"), ("cambria.ttc", "cambriab.ttf")]
# Bottles from 156 on: other texts and typefaces again, for the numbers in the README. They are given to the finished page. Nothing was changed after they were read.
RX8 = [
 ("Riverbend Pharmacy", "CORNELIUS HATCH", "LISOPRAN 30 MG TABLET", ["TAKE 1 TABLET BY MOUTH", "EACH DAY AT BREAKFAST"], ["RISE SLOWLY", "NO SALT SUBSTITUTES", "CALL IF YOUR LIPS SWELL"]),
 ("Hudson Family Drug", "MYRTLE JEFFERSON", "PENICORIL 500 MG TABLET", ["TAKE 1 TABLET 4 TIMES", "A DAY FOR 10 DAYS"], ["FINISH ALL TABLETS", "TAKE ON EMPTY STOMACH", "STOP IF YOU GET A RASH"]),
 ("Sycamore Street Rx", "LELAND BROUSSARD", "TRAZOLAM 150 MG TABLET", ["TAKE 1/2 TABLET AT", "BEDTIME FOR 1 WEEK"], ["MAY CAUSE DROWSINESS", "DO NOT DRINK ALCOHOL", "GET UP WITH CARE"]),
 ("Capitol Pharmacy", "OPAL STURGEON", "PREDNIVAL 10 MG TABLET", ["TAKE 4 TABLETS TODAY,", "3 TOMORROW, THEN 2 DAILY"], ["TAKE WITH FOOD", "DO NOT STOP ON YOUR OWN", "MAY RAISE BLOOD SUGAR"]),
 ("Dogwood Drugs", "ELLSWORTH PINE", "TAMSUVAL 0.4 MG CAPSULE", ["TAKE 1 CAPSULE 30 MINUTES", "AFTER THE SAME MEAL DAILY"], ["MAY MAKE YOU FAINT", "DO NOT CRUSH OR CHEW", "TELL YOUR EYE SURGEON"]),
 ("Franklin Square Pharmacy", "WINIFRED ACOSTA", "INSUPREX 5 MG TABLET", ["TAKE 1 TABLET WITH LUNCH", "SKIP IT IF YOU DO NOT EAT"], ["CARRY SUGAR", "CHECK SUGAR TWICE A DAY", "LIMIT ALCOHOL"]),
 ("Harvest Moon Apothecary", "AMBROSE KILGORE", "CARBAMEX 200 MG TABLET", ["TAKE 2 TABLETS AT 9 AM", "AND 3 TABLETS AT 9 PM"], ["NO GRAPEFRUIT JUICE", "MAY BLUR YOUR VISION", "KEEP DRY"]),
 ("Lincoln Park Drug", "GENEVA TRUITT", "NITROFUREX 100 MG CAPSULE", ["TAKE 1 CAPSULE EVERY 12", "HOURS UNTIL ALL ARE GONE"], ["TAKE WITH FOOD", "MAY TURN URINE BROWN", "AVOID ANTACIDS"]),
]
FACES8 = [("arial.ttf", "arialbd.ttf"), ("TCM_____.TTF", "TCB_____.TTF"), ("ROCK.TTF", "ROCKB.TTF"), ("yugothr.ttc", "yugothb.ttc"), ("constan.ttf", "constanb.ttf"), ("BKANT.TTF", "ANTQUAB.TTF")]
def real(i):
    rng = np.random.default_rng(1700 + i); k = (i >= 60) + (i >= 84) + (i >= 108) + (i >= 132) + (i >= 156); shop, who, drug, sig, warn = (RX3, RX4, RX5, RX6, RX7, RX8)[k][i % 8]; reg, bold = (FACES3, FACES4, FACES5, FACES6, FACES7, FACES8)[k][(i // 2) % 6]; gap = [22, 36, 48][i % 3]; pt = S / 54.0; w, h = round(math.radians(360 - gap) * S), 800; im = Image.new("RGB", (w, h), (250, 250, 248)); d = ImageDraw.Draw(im)
    f = lambda p, b=0: ImageFont.truetype(F + (bold if b else reg), round(p * pt)); ink = (18, 18, 22); col = [(20, 84, 140), (150, 30, 40), (20, 100, 80)][i % 3]; printed = []; x, y = 40, 26
    def row(t, p, b=0, fill=ink, step=1.24, wide=None, at=None):
        nonlocal y
        while wide and d.textlength(t, font=f(p, b)) > wide: p -= 0.1
        d.text((at or x, y), t, font=f(p, b), fill=fill); y += p * pt * step; printed.append(t)
    row(shop, 13.6, 1, col, wide=1000); row(f"{rng.integers(100, 990)} {['Alder', 'Bay', 'Summit', 'Third', 'Lake', 'Cobb'][i % 6]} St  (555) 01{rng.integers(10, 99)}", 5.5, step=1.5); row(f"Rx {rng.integers(2000000, 8999999)}", 7, 1, step=1.35); row(who, 7.5, 1, step=1.5)
    for s in sig: row(s, 9.3, 1, wide=1000)
    y += 14; row(drug, 8.9, 1, wide=1000, step=1.4); row(f"Qty {[30, 60, 90][i % 3]}   Refills {rng.integers(0, 5)}   Discard after {rng.integers(1, 12):02d}/{rng.integers(1, 28):02d}/2027", 5.5); x1 = 1110; y = 40
    for s in ["Round white tablet", f"Dr. {['Okafor', 'Lindqvist', 'Brandt', 'Shah', 'Moreau', 'Tanaka'][i % 6]}", "Filled 12/02/2026", "Store at room", "temperature.", "Questions? Ask", "your pharmacist."]: row(s, 5.5, step=1.45, at=x1)
    q = x1
    while q < x1 + 330: b = int(rng.integers(3, 10)); d.rectangle((q, 580, q + b, 720), fill=ink); q += b + int(rng.integers(3, 10))
    sx = 1520; sw = w - sx - 24
    for k, s in enumerate(warn):
        ground, on = (STICK + STICK2)[(i * 3 + k) % 10]; top = 24 + k * 256; d.rectangle((sx, top, sx + sw, top + 236), fill=ground); line, rows = "", []
        for wd in s.split():
            if d.textlength((line + " " + wd).strip(), font=f(6.5, 1)) > sw - 40: rows.append(line); line = wd
            else: line = (line + " " + wd).strip()
        rows.append(line); y = top + 118 - len(rows) * 6.5 * pt * 0.62
        for r in rows: row(r, 6.5, 1, on, at=sx + 20)
    return np.array(im)[:, :, ::-1], dict(shop=shop, who=who, name=drug, sig=" ".join(sig), lines=printed, size=5.5, gapDeg=gap, warn=warn, pill=True)

def label(i):
    if i >= 36: return real(i)
    rng = np.random.default_rng(700 + i); new = i >= 12; shop, who, drug, sig, warn = (RX2 if new else RX)[i % 6]; reg, bold = (FACES2 if new else FACES)[(i // 2) % 4]; gap = [26, 44, 14][i % 3] if new else [18, 34, 52][i % 3]  # degrees of bare plastic
    w, h = round(math.radians(360 - gap) * S), 640; im = Image.new("RGB", (w, h), (250, 250, 248)); d = ImageDraw.Draw(im); size = [24, 28, 21][(i // 3) % 3] if new else [26, 23, 30][i % 3]
    f = lambda k, b=0: ImageFont.truetype(F + (bold if b else reg), int(size * k)); ink = (18, 18, 22); col = [(20, 84, 140), (150, 30, 40), (20, 100, 80)][i % 3]
    x, y = 40, 34; d.text((x, y), shop, font=f(1.5, 1), fill=col); y += size * 2; street = f"{rng.integers(100, 990)} {['Alder', 'Bay', 'Summit', 'Third', 'Lake', 'Cobb'][i % 6]} St  (555) 01{rng.integers(10, 99)}"
    d.text((x, y), street, font=f(0.8), fill=ink); y += size * 1.7; rx = f"Rx {rng.integers(2000000, 8999999)}"; d.text((x, y), rx, font=f(1.05, 1), fill=ink); y += size * 1.6; d.text((x, y), who, font=f(1.1, 1), fill=ink); y += size * 2
    for s in sig: d.text((x, y), s, font=f(1.35, 1), fill=ink); y += size * 1.9
    y += size * 0.4; d.text((x, y), drug, font=f(1.15, 1), fill=ink); y += size * 1.8; qty = f"Qty {[30, 60, 90][i % 3]}   Refills {rng.integers(0, 5)}   Discard after {rng.integers(1, 12):02d}/{rng.integers(1, 28):02d}/2027"; d.text((x, y), qty, font=f(0.8), fill=ink)
    printed = [shop, street, rx, who, *sig, drug, qty]
    mid = ["This medicine is a white tablet, oblong.", f"Prescriber: Dr. {['Okafor', 'Lindqvist', 'Brandt', 'Shah', 'Moreau', 'Tanaka'][i % 6]}", "Filled 12/02/2026 by KT", "Store at room temperature.", "Questions? Ask your pharmacist."]
    x1, y1 = 940, 60
    for s in mid: d.text((x1, y1), s, font=f(0.86), fill=ink); y1 += size * 1.75
    x = x1
    while x < x1 + 420: b = int(rng.integers(3, 10)); d.rectangle((x, 430, x + b, 540), fill=ink); x += b + int(rng.integers(3, 10))
    sx = 1530; sw = min(w - sx - 30, 520); sh = 170
    for k, s in enumerate(warn):
        ground, on = (STICK2 if new else STICK)[(i + k) % 5]; top = 30 + k * 200; d.rectangle((sx, top, sx + sw, top + sh), fill=ground); words, line, rows = s.split(), "", []
        for wd in words:
            if d.textlength((line + " " + wd).strip(), font=f(1.15, 1)) > sw - 40: rows.append(line); line = wd
            else: line = (line + " " + wd).strip()
        rows.append(line); yy = top + sh / 2 - len(rows) * size * 0.72
        printed += rows
        for r in rows: d.text((sx + 20, yy), r, font=f(1.15, 1), fill=on); yy += size * 1.44
    text = [*printed, *mid]
    return np.array(im)[:, :, ::-1], dict(shop=shop, who=who, name=drug, sig=" ".join(sig), lines=text, size=size, gapDeg=gap, warn=warn, pill=True)

def render(job):
    cv2.setNumThreads(1); i, out = job; rng = np.random.default_rng(900 + i); lab, truth = label(i); lh, lw = lab.shape[:2]; full = 2 * math.pi * S
    W, H, fps, n = 900, 900, 15, 165; d = float(rng.uniform(5, 8.5)); Rpx = float(rng.uniform(225, 285)); Fo = Rpx * math.sqrt(d * d - 1); cx0, y0 = W / 2 + rng.uniform(-18, 18), H / 2 + rng.uniform(-40, 40)
    speed = np.clip(1 + smooth(rng, n, 0.5), 0.25, None); theta = np.cumsum(speed); theta = theta / theta[-1] * math.radians(rng.uniform(395, 430)) + rng.uniform(0, 6.28)
    jx, jy, roll = smooth(rng, n, 8), smooth(rng, n, 6), smooth(rng, n, 1.0); glare = rng.uniform(-0.7, 0.7); gk = [60, 110, 0][i % 3]
    bg = cv2.GaussianBlur(rng.integers(60, 190, (H, W, 3)).astype(np.float32), (0, 0), 22); bg = (bg - bg.mean()) * 4 + 130
    # what is inside: a heap of pale tablets that turns with the bottle, drawn on a cylinder a little smaller than the bottle
    ph, pw = lh + 160, int(full); heap = np.full((ph, pw, 3), (18, 60, 120), np.float32)
    for _ in range(900): cv2.ellipse(heap, (int(rng.integers(0, pw)), int(rng.integers(0, ph))), (46, 21), float(rng.uniform(0, 180)), 0, 360, tuple(float(v) for v in np.array([150, 200, 228]) * rng.uniform(0.55, 1)), -1, cv2.LINE_AA)
    heap = cv2.GaussianBlur(heap, (0, 0), 1.6)
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", os.path.join(out, f"can-{i:02d}.mp4")], stdin=subprocess.PIPE)
    noise = rng.normal(0, 5, (H + 64, W + 64, 3)).astype(np.float32); x0, x1 = max(0, int(W / 2 - Rpx - 45)), min(W, int(W / 2 + Rpx + 45)); half = int((lh / 2 / S + 0.3) * Fo / (d - 1)) + 40; r0, r1 = max(0, int(y0 - half)), min(H, int(y0 + half))
    ys, xs = np.mgrid[r0:r1, x0:x1].astype(np.float32); back = cv2.GaussianBlur(bg.astype(np.float32), (0, 0), 0.8); tint = np.array([0.10, 0.45, 0.98], np.float32)
    for t in range(n):
        a = math.radians(roll[t]); cx, cy = cx0 + jx[t], y0 + jy[t]; X = (xs - cx) * math.cos(a) + (ys - cy) * math.sin(a); Y = -(xs - cx) * math.sin(a) + (ys - cy) * math.cos(a)
        u = X / Fo; q = u * d / np.sqrt(1 + u * u); hit = np.abs(q) < 0.999; root = np.arcsin(np.clip(q, -1, 1)); phi = (root - np.arctan(u)).astype(np.float32); cos = np.cos(phi); h = Y * (d - cos) / Fo
        mx = ((phi + theta[t]) * S) % full; my = h * S + lh / 2; inlab = hit & (my >= 0) & (my < lh - 1) & (mx < lw - 1); body = hit & (np.abs(h) < lh / 2 / S + 0.24)
        img = cv2.remap(lab, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        # the far wall, seen through the plastic: the blank back of the paper or the room, moving the other way
        far = (math.pi - root - np.arctan(u)).astype(np.float32); hf = Y * (d + np.cos(phi)) / Fo; fx = ((far + theta[t]) * S) % full; paper = (fx < lw) & (np.abs(hf) < lh / 2 / S)
        behind = np.where(paper[..., None], np.float32((205, 210, 214)), bg[r0:r1, x0:x1].astype(np.float32) * 1.05)
        pill = cv2.remap(heap, ((phi * 0.985 + theta[t]) * S % full).astype(np.float32), (my + 80).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        inside = np.where((h > -lh / 2 / S * 0.45)[..., None], pill * 0.92 + behind * 0.08, behind) * tint * (0.55 + 0.45 * cos)[..., None] + 6
        c = np.where(inlab[..., None], img * (0.45 + 0.6 * cos)[..., None], inside)
        if gk: c += (gk * np.exp(-((phi - glare) / 0.08) ** 2))[..., None]
        f = back.copy(); f[r0:r1, x0:x1] = cv2.GaussianBlur(np.where(body[..., None], c, bg[r0:r1, x0:x1]).astype(np.float32), (0, 0), 0.8); ox, oy = rng.integers(0, 64, 2); f += noise[oy:oy + H, ox:ox + W]
        ff.stdin.write(np.clip(f, 0, 255).astype(np.uint8).tobytes())
    ff.stdin.close(); ff.wait(); flat = np.full((lh, round(full), 3), 60, np.uint8); flat[:, :lw] = lab; cv2.imwrite(os.path.join(out, f"can-{i:02d}-flat.png"), flat)
    truth.update(id=f"can-{i:02d}", turnDeg=round(math.degrees(theta[-1] - theta[0])), distance=round(d, 2), radiusPx=round(Rpx, 1), glare=gk); return truth

if __name__ == "__main__":
    out = sys.argv[1]; count = int(sys.argv[2]) if len(sys.argv) > 2 else 12; first = int(sys.argv[3]) if len(sys.argv) > 3 else 0; os.makedirs(out, exist_ok=True)
    if os.environ.get("TRUTH"):  # only write down again what is printed on bottles that already exist
        rows = json.load(open(os.path.join(out, "truth.json"))); [r.update({k: v for k, v in label(int(r["id"][4:]))[1].items()}) for r in rows]; json.dump(rows, open(os.path.join(out, "truth.json"), "w"), indent=1); sys.exit()
    with ProcessPoolExecutor(5) as ex: rows = list(ex.map(render, [(i, out) for i in range(first, first + count)]))
    json.dump(rows, open(os.path.join(out, "truth.json"), "w"), indent=1); print(len(rows), "bottles")
