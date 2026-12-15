"""Friendly home-page spot illustrations in the hero's flat style. Prints a dict of name -> svg."""
import json

BG, SUN, HILL, NAVY, INK, PEACH, CLAY, CREAM, SAGE = "#e2e9e1", "#f3e6d0", "#c3d3c6", "#344a73", "#293a54", "#dcb59c", "#a8775f", "#fffaf1", "#8fa08a"
SKIN = ["#d5a88c", "#b98266", "#8a5a44", "#e8c3a6"]
HAIR = ["#e6ddd0", "#493d39", "#2b2421", "#8a5a3c"]


def f(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")


def bust(x, y, s, skin, hair, top, style="short", face=1):
    """A friendly head-and-shoulders figure centred on head (x, y), scale s."""
    S = lambda v: f(v * s)
    X = lambda d: f(x + d * s)
    Y = lambda d: f(y + d * s)
    out = []
    if style == "long":
        out.append(f'<path d="M{X(-22)} {Y(-2)}Q{X(-26)} {Y(30)} {X(-14)} {Y(36)}H{X(14)}Q{X(26)} {Y(30)} {X(22)} {Y(-2)}Z" fill="{hair}"/>')
    out.append(f'<path d="M{X(-38)} {Y(70)}Q{X(-38)} {Y(28)} {X(0)} {Y(26)}Q{X(38)} {Y(28)} {X(38)} {Y(70)}Z" fill="{top}"/>')
    out.append(f'<path d="M{X(-7)} {Y(14)}H{X(7)}V{Y(29)}Q{X(0)} {Y(33)} {X(-7)} {Y(29)}Z" fill="{skin}"/>')
    out.append(f'<circle cx="{X(0)}" cy="{Y(0)}" r="{S(20)}" fill="{skin}"/>')
    if style == "bun":
        out.append(f'<circle cx="{X(0)}" cy="{Y(-24)}" r="{S(9)}" fill="{hair}"/>')
    if style != "bald":
        out.append(f'<path d="M{X(-21)} {Y(2)}Q{X(-23)} {Y(-24)} {X(0)} {Y(-23)}Q{X(23)} {Y(-24)} {X(21)} {Y(2)}Q{X(16)} {Y(-11)} {X(0)} {Y(-11)}Q{X(-12)} {Y(-11)} {X(-21)} {Y(2)}Z" fill="{hair}"/>')
    eye = INK
    out.append(f'<circle cx="{X(-7 * face)}" cy="{Y(2)}" r="{S(1.8)}" fill="{eye}"/><circle cx="{X(5 * face)}" cy="{Y(2)}" r="{S(1.8)}" fill="{eye}"/>')
    out.append(f'<path d="M{X(-5)} {Y(9)}Q{X(-1 * face)} {Y(14)} {X(4)} {Y(9)}" fill="none" stroke="{eye}" stroke-width="{S(1.8)}" stroke-linecap="round"/>')
    out.append(f'<circle cx="{X(-12 * face)}" cy="{Y(8)}" r="{S(3)}" fill="{PEACH}" opacity=".55"/>')
    return "".join(out)


def frame(body, w=240, h=160):
    return (f'<svg viewBox="0 0 {w} {h}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">'
            f'<rect width="{w}" height="{h}" rx="22" fill="{BG}"/>{body}</svg>')


def heart(cx, cy, s, fill):
    return (f'<path d="M{f(cx)} {f(cy + 9 * s)}C{f(cx - 14 * s)} {f(cy)} {f(cx - 10 * s)} {f(cy - 10 * s)} {f(cx - 4 * s)} {f(cy - 9 * s)}'
            f'Q{f(cx)} {f(cy - 9 * s)} {f(cx)} {f(cy - 4 * s)}Q{f(cx)} {f(cy - 9 * s)} {f(cx + 4 * s)} {f(cy - 9 * s)}'
            f'C{f(cx + 10 * s)} {f(cy - 10 * s)} {f(cx + 14 * s)} {f(cy)} {f(cx)} {f(cy + 9 * s)}Z" fill="{fill}"/>')


def sparkle(cx, cy, r, fill):
    return f'<path d="M{f(cx)} {f(cy - r)}Q{f(cx + r * .18)} {f(cy - r * .18)} {f(cx + r)} {f(cy)}Q{f(cx + r * .18)} {f(cy + r * .18)} {f(cx)} {f(cy + r)}Q{f(cx - r * .18)} {f(cy + r * .18)} {f(cx - r)} {f(cy)}Q{f(cx - r * .18)} {f(cy - r * .18)} {f(cx)} {f(cy - r)}Z" fill="{fill}"/>'


hill = f'<path d="M0 128Q70 108 130 124T240 116V138Q240 160 218 160H22Q0 160 0 138Z" fill="{HILL}"/>'

ART = {}

# Two people talking it through: a question and a warm reply.
ART["talk"] = frame(
    f'<circle cx="120" cy="58" r="40" fill="{SUN}"/>{hill}'
    + bust(72, 92, 1, SKIN[0], HAIR[0], NAVY, "short")
    + bust(168, 92, 1, SKIN[1], HAIR[1], CLAY, "long", face=-1)
    + f'<rect x="38" y="18" width="46" height="34" rx="12" fill="{CREAM}"/><path d="M56 52l4 9 6-9Z" fill="{CREAM}"/>'
    + f'<text x="61" y="44" text-anchor="middle" font-family="Georgia,serif" font-size="24" font-weight="700" fill="{NAVY}">?</text>'
    + f'<rect x="158" y="20" width="46" height="32" rx="12" fill="{CREAM}"/><path d="M180 52l-4 9-6-9Z" fill="{CREAM}"/>'
    + heart(181, 37, .9, PEACH)
)

# New treatments: a friendly medicine bottle with a capsule and sparkles.
ART["medicine"] = frame(
    f'<circle cx="160" cy="58" r="38" fill="{SUN}"/>{hill}'
    f'<rect x="80" y="44" width="40" height="14" rx="4" fill="{CLAY}"/>'
    f'<rect x="72" y="56" width="56" height="78" rx="12" fill="{NAVY}"/>'
    f'<rect x="80" y="78" width="40" height="34" rx="6" fill="{CREAM}"/>'
    f'<path d="M100 85v20M90 95h20" stroke="{SAGE}" stroke-width="5" stroke-linecap="round"/>'
    f'<g transform="rotate(-30 160 118)"><rect x="140" y="108" width="40" height="20" rx="10" fill="{CREAM}"/><path d="M160 108h10a10 10 0 0 1 0 20h-10Z" fill="{PEACH}"/></g>'
    + sparkle(150, 40, 9, CREAM) + sparkle(178, 78, 6, CREAM) + sparkle(52, 60, 7, CREAM)
)

# Closer monitoring: a smiling care-team member with a clipboard and a heart.
ART["care"] = frame(
    f'<circle cx="84" cy="60" r="38" fill="{SUN}"/>{hill}'
    + bust(112, 82, 1.05, SKIN[2], HAIR[2], SAGE, "bun")
    + f'<path d="M100 112l12 16 12-16" fill="none" stroke="{CREAM}" stroke-width="4" stroke-linejoin="round"/>'
    + f'<rect x="148" y="70" width="44" height="58" rx="6" fill="{CREAM}" transform="rotate(8 170 99)"/>'
    + f'<rect x="160" y="64" width="20" height="10" rx="3" fill="{CLAY}" transform="rotate(8 170 69)"/>'
    + f'<path d="M158 92h24M157 102h22M156 112h16" stroke="{HILL}" stroke-width="4" stroke-linecap="round" transform="rotate(8 170 102)"/>'
    + f'<circle cx="190" cy="40" r="16" fill="{CREAM}"/>' + heart(190, 41, .8, PEACH)
)

# Shaping future care: three people side by side under the sun.
ART["together"] = frame(
    f'<circle cx="120" cy="54" r="42" fill="{SUN}"/>{hill}'
    + bust(64, 96, .82, SKIN[3], HAIR[3], CLAY, "long")
    + bust(176, 96, .82, SKIN[1], HAIR[0], SAGE, "short", face=-1)
    + bust(120, 86, .95, SKIN[2], HAIR[2], NAVY, "short")
    + sparkle(42, 34, 7, CREAM) + sparkle(200, 30, 8, CREAM)
)

# Your pace: a person walking a winding path toward the sun.
ART["path"] = frame(
    f'<circle cx="182" cy="50" r="30" fill="{SUN}"/>'
    f'<path d="M0 96Q60 74 120 90T240 80V138Q240 160 218 160H22Q0 160 0 138Z" fill="{HILL}"/>'
    f'<path d="M58 160Q86 132 132 124T196 92" fill="none" stroke="{CREAM}" stroke-width="16" stroke-linecap="round"/>'
    f'<path d="M30 108v-14M30 98q-8-4-8-12M30 100q8-4 10-11" stroke="#637f65" stroke-width="3" fill="none" stroke-linecap="round"/>'
    f'<path d="M214 104v-14M214 94q-7-3-8-10M214 96q8-3 9-10" stroke="#637f65" stroke-width="3" fill="none" stroke-linecap="round"/>'
    # walker
    f'<circle cx="118" cy="78" r="9" fill="{SKIN[1]}"/><path d="M109 78q0-12 9-12t9 10q-6-5-18 2Z" fill="{HAIR[1]}"/>'
    f'<path d="M110 90q8-4 16 0l2 22h-20Z" fill="{NAVY}"/>'
    f'<path d="M112 111l-6 18M124 111l8 16" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>'
    f'<path d="M111 94l-8 14M126 94l8 12" stroke="{SKIN[1]}" stroke-width="4" stroke-linecap="round"/>'
)

if __name__ == "__main__":
    print(json.dumps(ART))
