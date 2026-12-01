#!/usr/bin/env python3
"""
Builds a printable weekly schedule PDF from the Masters Gym Google Sheet,
the same sheet the website and the .ics feeds read.

What it writes into /feeds/:
  schema.pdf          The schedule that applies right now, one page with the
                      whole week laid out. Same URL forever, so members can
                      bookmark it or save it to their phone.
  schema-nasta.pdf    Only when the schedule is about to change (a holiday
                      schedule, a new term) within the next few weeks: the
                      coming schedule, one page per distinct week layout.
                      Deleted again once there is nothing upcoming.
  schema-pdf.json     Small description of the two files, read by
                      schema.html to label the download buttons.

"A schedule period" is worked out from the sheet itself: every week from
now on is laid out using the same rules as the website (Gäller från/till,
Stängt rows, Aktiv, Status), and consecutive weeks that look identical are
one period. When the sheet changes, or a new period begins, the files change
and the workflow commits them. Nothing else needs to be done by hand.

The PDF is byte-for-byte identical when the schedule has not changed
(reportlab's invariant mode), so the workflow only commits real changes.

Run manually:  python3 scripts/generate_schedule_pdf.py
Test with a local CSV:  SCHEDULE_CSV_FILE=path.csv python3 scripts/generate_schedule_pdf.py
"""

import json
import os
import sys
from datetime import date, datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import generate_ics as ics  # noqa: E402  (shared parsing, one source of truth)

from reportlab.lib.colors import HexColor, white  # noqa: E402
from reportlab.lib.pagesizes import A4, landscape  # noqa: E402
from reportlab.lib.utils import ImageReader, simpleSplit  # noqa: E402
from reportlab.pdfbase import pdfmetrics  # noqa: E402
from reportlab.pdfbase.ttfonts import TTFont  # noqa: E402
from reportlab.pdfgen import canvas  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'feeds')
CURRENT_PDF = 'schema.pdf'
NEXT_PDF = 'schema-nasta.pdf'
META_JSON = 'schema-pdf.json'
LOGO = os.path.join(ROOT, 'mg-logo-dark.png')
FONT_DIR = os.path.join(ROOT, 'assets', 'fonts')

WEEKS_AHEAD = 26          # how far ahead periods are worked out
NEXT_NOTICE_DAYS = 28     # offer the upcoming schedule this long before it starts
NEXT_MAX_PAGES = 4

# Same colours and order as SCHEDULE_CATS in assets/js/shared.js.
CATS = [
    ('nybörjare', 'Nybörjare', '#74C1BB'),
    ('fortsättning', 'Fortsättning', '#E0A64D'),
    ('barn & junior', 'Barn & Junior', '#C97BD1'),
    ('alla nivåer', 'Alla nivåer', '#6FA3E0'),
]
DAYS = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag']
MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli',
          'augusti', 'september', 'oktober', 'november', 'december']

INK = HexColor('#141410')
MUTED = HexColor('#6B6A64')
CARD = HexColor('#F4F3EF')
RULE = HexColor('#DEDCD5')
TEAL = HexColor('#2A9D94')   # the kicker in the logo, a touch darker for text on white

FONTS = {
    'black': 'BarlowCondensed-BlackItalic',
    'bold': 'BarlowCondensed-Bold',
    'medium': 'BarlowCondensed-Medium',
    'regular': 'BarlowCondensed-Regular',
}


def register_fonts():
    for name in FONTS.values():
        pdfmetrics.registerFont(TTFont(name, os.path.join(FONT_DIR, name + '.ttf')))


# --- Schedule model ---------------------------------------------------------

def classes_on(rows, d):
    """Classes on date d, using the same rules as showsOn() on the website."""
    out = []
    for r in rows:
        if ics.SWEDISH_DAY_TO_PYTHON_WEEKDAY.get(r['day']) != d.weekday():
            continue
        dated = bool(r['valid_from'] or r['valid_to'])
        if r['valid_from'] and d < r['valid_from']:
            continue
        if r['valid_to'] and d > r['valid_to']:
            continue
        if not dated and ics.closed_on(d):
            continue
        out.append(r)
    return sorted(out, key=lambda r: (r['time'], r['name']))


def closure_on(d):
    for c in ics.CLOSURES:
        if c['start'] <= d <= c['end']:
            return c
    return None


def day_layout(rows, d):
    classes = classes_on(rows, d)
    closed = None
    c = closure_on(d)
    # Only call a day closed if it normally has classes; an empty Saturday
    # is just an empty Saturday.
    if c and any(ics.SWEDISH_DAY_TO_PYTHON_WEEKDAY.get(r['day']) == d.weekday()
                 and not (r['valid_from'] or r['valid_to']) for r in rows):
        closed = c.get('label') or ''
    return {
        'classes': tuple((r['time'], r['name'], r['level'], first_cat(r)) for r in classes),
        'closed': closed,
    }


def first_cat(r):
    for key, _, _ in CATS:
        if r['categories'].get(key) or (key == 'alla nivåer' and r['categories'].get('öppna pass')):
            return key
    return None


def week_signature(layout):
    return tuple((tuple(day['classes']), day['closed']) for day in layout)


def build_periods(rows, today):
    """Consecutive weeks with the same layout, starting with this week."""
    monday = today - timedelta(days=today.weekday())
    periods = []
    for w in range(WEEKS_AHEAD):
        start = monday + timedelta(weeks=w)
        layout = [day_layout(rows, start + timedelta(days=i)) for i in range(7)]
        sig = week_signature(layout)
        if periods and periods[-1]['sig'] == sig:
            periods[-1]['end'] = start + timedelta(days=6)
            periods[-1]['weeks'] += 1
        else:
            periods.append({'sig': sig, 'layout': layout, 'start': start,
                            'end': start + timedelta(days=6), 'weeks': 1})
    periods[-1]['open_ended'] = True   # runs past the horizon: "tills vidare"
    return periods


# --- Labels -----------------------------------------------------------------

def fmt(d, year=False):
    s = f'{d.day} {MONTHS[d.month - 1]}'
    return f'{s} {d.year}' if year else s


def fmt_range(a, b):
    if a.year != b.year:
        return f'{fmt(a, True)} – {fmt(b, True)}'
    if a.month == b.month:
        return f'{a.day}–{b.day} {MONTHS[a.month - 1]} {a.year}'
    return f'{fmt(a)} – {fmt(b, True)}'


def period_label(p, today):
    open_ended = p.get('open_ended')
    if p['start'] <= today:
        return 'Gäller tills vidare' if open_ended else f'Gäller t.o.m. {fmt(p["end"], True)}'
    if open_ended:
        return f'Gäller från {fmt(p["start"], True)}'
    return f'Gäller {fmt_range(p["start"], p["end"])}'


def closure_notes(p):
    """One line per closure that touches this period."""
    notes = []
    for c in ics.CLOSURES:
        if c['end'] < p['start'] or c['start'] > p['end']:
            continue
        when = f'Stängt {fmt(c["start"])}' if c['start'] == c['end'] else \
            f'Stängt {fmt(c["start"])} – {fmt(c["end"])}'
        notes.append(when + (f' ({c["label"]})' if c.get('label') else ''))
    return notes


# --- Drawing ----------------------------------------------------------------

PAGE_W, PAGE_H = landscape(A4)
M = 30            # page margin
GAP = 6           # gap between day columns
COL_W = (PAGE_W - 2 * M - 6 * GAP) / 7


def card_lines(cls, scale):
    time, name, level, _ = cls
    w = COL_W - 16
    name_lines = simpleSplit(name, FONTS['bold'], 11.5 * scale, w)
    level_lines = simpleSplit(level, FONTS['regular'], 9.5 * scale, w) if level else []
    return name_lines, level_lines


def card_height(cls, scale):
    name_lines, level_lines = card_lines(cls, scale)
    return (8 + 13 * scale + 2 + len(name_lines) * 12.5 * scale
            + len(level_lines) * 10.5 * scale + 7)


def column_height(day, scale):
    if not day['classes']:
        return 40
    return sum(card_height(c, scale) for c in day['classes']) + 5 * (len(day['classes']) - 1) \
        + (24 if day['closed'] is not None else 0) + 12


def draw_page(c, p, today, show_dates):
    c.setFillColor(white)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)

    # Header: logo, title, period
    logo = ImageReader(LOGO)
    lw, lh = logo.getSize()
    logo_h = 64
    logo_w = logo_h * lw / lh
    top = PAGE_H - M
    c.drawImage(logo, M, top - logo_h, logo_w, logo_h, mask='auto')
    tx = M + logo_w + 16
    c.setFillColor(INK)
    c.setFont(FONTS['black'], 46)
    c.drawString(tx, top - 40, 'VECKOSCHEMA')
    c.setFillColor(TEAL)
    c.setFont(FONTS['bold'], 15)
    c.drawString(tx + 2, top - 60, period_label(p, today).upper())

    c.setFillColor(INK)
    c.setFont(FONTS['bold'], 13)
    c.drawRightString(PAGE_W - M, top - 14, 'MASTERS GYM')
    c.setFillColor(MUTED)
    c.setFont(FONTS['regular'], 10.5)
    for i, line in enumerate(['Kick- & Thaiboxning · Stockholm',
                              'Norra Agnegatan 36 · T-bana Rådhuset',
                              'mastersgym.se']):
        c.drawRightString(PAGE_W - M, top - 29 - i * 12.5, line)

    header_bottom = top - logo_h - 14
    c.setStrokeColor(INK)
    c.setLineWidth(1.6)
    c.line(M, header_bottom, PAGE_W - M, header_bottom)

    # Footer, drawn first so the grid knows how much room it has
    notes = closure_notes(p)
    footer_top = M + 30 + 14 * len(notes)
    draw_footer(c, notes)

    # Day grid
    grid_top = header_bottom - 12
    head_h = 34 if show_dates else 26
    avail = grid_top - head_h - 8 - footer_top - 10
    # Largest text that still fits, so a quiet week reads well on a phone
    # and a busy one still fits on the page.
    scale = 1.3
    while scale > 0.6 and max(column_height(d, scale) for d in p['layout']) > avail:
        scale -= 0.03

    for i, day in enumerate(p['layout']):
        x = M + i * (COL_W + GAP)
        d = p['start'] + timedelta(days=i)
        c.setFillColor(INK)
        c.roundRect(x, grid_top - head_h, COL_W, head_h, 4, stroke=0, fill=1)
        c.setFillColor(white)
        c.setFont(FONTS['black'], 15)
        c.drawCentredString(x + COL_W / 2, grid_top - 19, DAYS[i].upper())
        if show_dates:
            c.setFont(FONTS['medium'], 9.5)
            c.drawCentredString(x + COL_W / 2, grid_top - 30, fmt(d))
        y = grid_top - head_h - 8
        draw_day(c, x, y, day, scale)


def draw_day(c, x, y, day, scale):
    if day['closed'] is not None and not day['classes']:
        c.setFillColor(INK)
        c.setFont(FONTS['black'], 15)
        c.drawCentredString(x + COL_W / 2, y - 18, 'STÄNGT')
        if day['closed']:
            c.setFillColor(MUTED)
            c.setFont(FONTS['regular'], 10.5)
            c.drawCentredString(x + COL_W / 2, y - 31,
                                simpleSplit(day['closed'], FONTS['regular'], 10.5, COL_W - 4)[0])
        return
    if day['closed'] is not None:
        # The normal schedule is closed but special classes run: say so.
        c.setFillColor(TEAL)
        c.setFont(FONTS['bold'], 10.5)
        c.drawCentredString(x + COL_W / 2, y - 12,
                            simpleSplit('Ändrat: ' + (day['closed'] or 'specialschema'),
                                        FONTS['bold'], 10.5, COL_W - 4)[0].upper())
        y -= 20
    if not day['classes']:
        if day['closed'] is None:
            c.setFillColor(MUTED)
            c.setFont(FONTS['medium'], 11)
            c.drawCentredString(x + COL_W / 2, y - 18, 'Inga pass')
        return
    for cls in day['classes']:
        h = card_height(cls, scale)
        time, name, level, cat = cls
        c.setFillColor(CARD)
        c.roundRect(x, y - h, COL_W, h, 4, stroke=0, fill=1)
        color = next((HexColor(col) for key, _, col in CATS if key == cat), RULE)
        c.setFillColor(color)
        c.rect(x, y - h, 3.2, h, stroke=0, fill=1)
        ty = y - 8 - 11 * scale
        c.setFillColor(INK)
        c.setFont(FONTS['black'], 14 * scale)
        c.drawString(x + 9, ty, time.replace('-', '–'))
        ty -= 2 + 12.5 * scale
        name_lines, level_lines = card_lines(cls, scale)
        c.setFont(FONTS['bold'], 11.5 * scale)
        for line in name_lines:
            c.drawString(x + 9, ty, line)
            ty -= 12.5 * scale
        c.setFillColor(MUTED)
        c.setFont(FONTS['regular'], 9.5 * scale)
        for line in level_lines:
            c.drawString(x + 9, ty + 1.5, line)
            ty -= 10.5 * scale
        y -= h + 5


def draw_footer(c, notes):
    y = M
    for i, note in enumerate(reversed(notes)):
        c.setFillColor(INK)
        c.setFont(FONTS['bold'], 11)
        c.drawString(M, y + 30 + i * 14, note + '.')
    c.setStrokeColor(RULE)
    c.setLineWidth(0.8)
    c.line(M, y + 20, PAGE_W - M, y + 20)
    lx = M
    c.setFont(FONTS['medium'], 10.5)
    for _, label, col in CATS:
        c.setFillColor(HexColor(col))
        c.circle(lx + 4, y + 6.5, 4, stroke=0, fill=1)
        c.setFillColor(INK)
        c.drawString(lx + 12, y + 3, label)
        lx += 12 + c.stringWidth(label, FONTS['medium'], 10.5) + 16
    c.setFillColor(MUTED)
    c.setFont(FONTS['regular'], 10)
    c.drawRightString(PAGE_W - M, y + 3,
                      'Öppet 30 min före första och efter sista passet · '
                      'Alltid aktuellt schema och kalenderprenumeration: mastersgym.se/schema.html')


def write_pdf(path, pages, today, title):
    c = canvas.Canvas(path, pagesize=(PAGE_W, PAGE_H), invariant=1)
    c.setTitle(title)
    c.setAuthor('Masters Gym')
    c.setSubject('Veckoschema, Masters Gym Stockholm')
    for p in pages:
        # A one-week period (a holiday week, say) gets dates on the day
        # headers; a normal repeating schedule doesn't need them.
        draw_page(c, p, today, show_dates=(p['weeks'] == 1 and not p.get('open_ended')))
        c.showPage()
    c.save()


# --- Main -------------------------------------------------------------------

def load_rows():
    local = os.environ.get('SCHEDULE_CSV_FILE')
    if local:
        with open(local, encoding='utf-8-sig') as f:
            return ics.parse_csv(f.read())
    return ics.fetch_rows()


def main():
    today = datetime.now().date()
    if os.environ.get('SCHEDULE_TODAY'):
        today = date.fromisoformat(os.environ['SCHEDULE_TODAY'])
    try:
        rows = load_rows()
    except Exception as e:
        print(f'ERROR fetching or parsing schedule CSV: {e}', file=sys.stderr)
        sys.exit(1)
    if not rows:
        print('ERROR: no schedule rows parsed, keeping the existing PDF', file=sys.stderr)
        sys.exit(1)

    register_fonts()
    periods = build_periods(rows, today)
    current = periods[0]
    upcoming = []
    for p in periods[1:]:
        if p['start'] > today + timedelta(days=NEXT_NOTICE_DAYS) and not upcoming:
            break
        if p['sig'] == current['sig']:
            break   # back to the schedule that applies now: nothing new to show
        upcoming.append(p)
        # Stop once the schedule settles into something lasting, or the
        # notice window is used up.
        if p['weeks'] > 1 or p.get('open_ended') or len(upcoming) >= NEXT_MAX_PAGES:
            break

    os.makedirs(OUT_DIR, exist_ok=True)
    write_pdf(os.path.join(OUT_DIR, CURRENT_PDF), [current], today, 'Masters Gym – Veckoschema')
    meta = {'current': {'file': f'feeds/{CURRENT_PDF}', 'label': period_label(current, today)},
            'next': None}
    next_path = os.path.join(OUT_DIR, NEXT_PDF)
    if upcoming:
        write_pdf(next_path, upcoming, today, 'Masters Gym – Kommande schema')
        first, last = upcoming[0], upcoming[-1]
        label = (f'Från {fmt(first["start"], True)}' if last.get('open_ended')
                 else fmt_range(first['start'], last['end']))
        short = lambda d: f'{d.day} {MONTHS[d.month - 1][:3]}'
        label_short = (f'från {short(first["start"])}' if last.get('open_ended')
                       else f'{short(first["start"])} – {short(last["end"])}')
        meta['next'] = {'file': f'feeds/{NEXT_PDF}', 'label': label, 'short': label_short,
                        'starts': first['start'].isoformat()}
    elif os.path.exists(next_path):
        os.remove(next_path)
    with open(os.path.join(OUT_DIR, META_JSON), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(f'Wrote {CURRENT_PDF} ({meta["current"]["label"]})'
          + (f' and {NEXT_PDF} ({meta["next"]["label"]}, {len(upcoming)} page(s))' if upcoming else ''))


if __name__ == '__main__':
    main()
