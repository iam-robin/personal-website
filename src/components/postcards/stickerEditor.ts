/* Sticking up to three stickers on the card in the form, wherever it has room. */
import { MAX_SIZE, MAX_STICKERS, MIN_SIZE, clamp, type PostcardSticker, type StickerArea } from "../../utils/postcardStickers";

/** `home` is where the sender put it. A message that grows can push it out;
    once there is room again it goes back. */
type Item = { el: HTMLElement; s: PostcardSticker; home: Pick<PostcardSticker, "area" | "x" | "y"> };

const DRAG_SLOP = 6;
// In the card's em, as set in StickerArea: a sticker, the least room it needs,
// and what is kept free above a message.
const STICKER = 4.5;
const LEAST = 3.2;
const ABOVE = 5;

export function stickerEditor(
    stage: HTMLElement,
    strip: HTMLElement,
    on: { change: (total: number, news?: "moved" | "back") => void; use: () => void },
) {
    const picks = [...strip.querySelectorAll<HTMLButtonElement>("[data-motif]")];
    const find = (area: StickerArea) => stage.querySelector<HTMLElement>(`.pc-area-${area}`)!;
    // Above and below the message, an area is whatever the message leaves over,
    // so a sticker can't lie on a word.
    const areas = { top: find("top"), bottom: find("bottom"), right: find("right") };
    const left = areas.top.parentElement!;
    const right = areas.right.parentElement!;
    const text = left.querySelector<HTMLElement>(".pc-body")!;
    let items: Item[] = [];

    const tally = (news?: "moved" | "back") => {
        for (const b of picks) b.disabled = items.length >= MAX_STICKERS;
        on.change(items.length, news);
    };

    function place({ el, s }: Item) {
        el.style.setProperty("--x", String(s.x));
        el.style.setProperty("--y", String(s.y));
        el.style.setProperty("--s", String(s.size));
        // Inside the filter, so the shadow keeps falling down.
        el.querySelector("svg g > g")!.setAttribute("transform", `rotate(${s.turn} 50 50)`);
    }

    const em = () => parseFloat(getComputedStyle(left).fontSize);

    /** Whether an area can take a sticker. Under the message there has to be a
        gap; above it, room to push the message down. */
    const fits = (area: StickerArea, moving?: HTMLElement) => {
        if (area === "right" || areas[area].childElementCount) return true;
        const staying = areas.bottom.childElementCount - (moving?.parentElement === areas.bottom ? 1 : 0);
        // The last one to leave the top gives that room back underneath.
        const freed = moving?.parentElement === areas.top && areas.top.childElementCount === 1 ? areas.top.clientHeight : 0;
        // So does the room only held open above.
        const held = area === "top" && !areas.top.childElementCount ? areas.top.clientHeight : 0;
        const spare = areas.bottom.clientHeight + freed + held - (staying && area === "top" ? LEAST * em() : 0);
        return spare >= (area === "top" ? ABOVE : LEAST) * em();
    };

    /** The spot in an area that is furthest from what's stuck there already. */
    const spot = (area: StickerArea, except?: Item) => {
        const others = items.filter((i) => i !== except && i.s.area === area).map((i) => i.s);
        if (!others.length) return { x: 0.25, y: 0.4 };
        const width = areas[area].clientWidth - STICKER * em();
        const height = Math.max(0, areas[area].clientHeight - STICKER * em());
        const gap = (x: number, y: number) => Math.min(...others.map((o) => Math.hypot((x - o.x) * width, (y - o.y) * height)));
        const corners = [[0, 0], [1, 0], [0, 1], [1, 1]];
        const [x, y] = corners.reduce((best, c) => (gap(c[0], c[1]) > gap(best[0], best[1]) ? c : best));
        return { x, y };
    };

    /** Settles every sticker for the message as it is now, and marks the areas
        that have room. The one above the message is only offered when both
        still fit, so it never takes the room underneath away. */
    function settle() {
        if (!stage.offsetHeight) return;
        let news: "moved" | "back" | undefined;
        areas.top.classList.remove("open");

        const evict = (area: StickerArea) => {
            for (const item of items.filter((i) => i.s.area === area)) {
                areas.right.append(item.el);
                Object.assign(item.s, spot("right", item), { area: "right" });
                place(item);
                news = "moved";
            }
        };
        const end = left.clientHeight - parseFloat(getComputedStyle(left).paddingBottom);
        if (areas.top.childElementCount && text.offsetTop + text.offsetHeight > end + 2) evict("top");
        if (areas.bottom.childElementCount && areas.bottom.clientHeight < LEAST * em()) evict("bottom");

        for (const area of ["bottom", "top"] as const) {
            for (const item of items.filter((i) => i.home.area === area && i.s.area !== area)) {
                if (!fits(area, item.el)) continue;
                areas[area].append(item.el);
                Object.assign(item.s, item.home);
                place(item);
                news ??= "back";
            }
        }

        const room = areas.bottom.clientHeight;
        areas.right.classList.add("open");
        areas.bottom.classList.toggle("open", areas.bottom.childElementCount > 0 || room >= LEAST * em());
        areas.top.classList.toggle("open", areas.top.childElementCount > 0 || room >= (LEAST + ABOVE) * em());
        if (news) tally(news);
    }

    /** The free area under a point, if it's one that has room. */
    const areaAt = (x: number, y: number, moving?: HTMLElement): StickerArea | null => {
        const over = (el: Element) => {
            const box = el.getBoundingClientRect();
            return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
        };
        if (over(right)) return "right";
        if (!over(left)) return null;
        const line = text.getBoundingClientRect();
        const area = y < line.top + line.height / 2 ? "top" : "bottom";
        return fits(area, moving) ? area : null;
    };

    const deselect = () => stage.querySelector(".pc-sticker.selected")?.classList.remove("selected");

    /** Without a point it lands under the message, or beside the stamp.
        `saved` is one from an earlier try, put back quietly. */
    function add(motif: string, point?: { x: number; y: number }, saved?: PostcardSticker) {
        const pick = picks.find((b) => b.dataset.motif === motif);
        if (!pick || items.length >= MAX_STICKERS) return;
        const dropped = point && areaAt(point.x, point.y);
        if (point && !dropped) return;
        const area: StickerArea = saved?.area || dropped || (!items.length && fits("bottom") ? "bottom" : "right");

        const el = document.createElement("div");
        el.className = "pc-sticker";
        el.append(pick.querySelector("svg")!.cloneNode(true));
        const s: PostcardSticker = saved ?? { motif, area, ...spot(area), size: 1, turn: Math.round(Math.random() * 20 - 10) };
        const item: Item = { el, s, home: { area, x: s.x, y: s.y } };
        items.push(item);
        areas[area].append(el);

        const stay = () => { item.home = { area: s.area, x: s.x, y: s.y }; };
        const move = (x: number, y: number) => { s.x = clamp(x, 0, 1); s.y = clamp(y, 0, 1); place(item); stay(); };
        const enter = (next: StickerArea) => { s.area = next; areas[next].append(el); stay(); settle(); };
        /** Puts its top left corner at a point of the window. */
        const moveTo = (x: number, y: number) => {
            const box = areas[s.area].getBoundingClientRect();
            // The travel is the area less the sticker, which never leaves it.
            move((x - box.left) / Math.max(1, box.width - el.offsetWidth), (y - box.top) / Math.max(1, box.height - el.offsetHeight));
        };
        const shape = (size: number, turn: number) => { s.size = clamp(size, MIN_SIZE, MAX_SIZE); s.turn = Math.round(turn) % 360; place(item); };
        const select = () => { deselect(); el.classList.add("selected"); on.use(); };
        const remove = () => { el.remove(); items = items.filter((i) => i !== item); tally(); settle(); };

        const name = pick.getAttribute("aria-label")!.replace("Stick on: ", "");
        el.tabIndex = 0;
        el.setAttribute("role", "button");
        el.setAttribute("aria-label", `${name} sticker. Arrow keys move it, plus and minus resize it, R turns it, Delete removes it.`);

        const peel = document.createElement("button");
        peel.type = "button";
        peel.className = "peel";
        peel.textContent = "×";
        peel.setAttribute("aria-label", `Remove ${name} sticker`);
        peel.addEventListener("pointerdown", (e) => e.stopPropagation());
        peel.addEventListener("click", remove);

        const handle = document.createElement("span");
        handle.className = "handle";
        handle.textContent = "⤡";
        handle.setAttribute("aria-hidden", "true");
        el.append(handle, peel);

        /** Follows one pointer until it lifts. */
        const follow = (step: (e: PointerEvent) => void) => {
            el.classList.add("editing");
            const end = () => {
                el.classList.remove("editing");
                removeEventListener("pointermove", step);
                removeEventListener("pointerup", end);
                removeEventListener("pointercancel", end);
            };
            addEventListener("pointermove", step);
            addEventListener("pointerup", end);
            addEventListener("pointercancel", end);
        };

        el.addEventListener("pointerdown", (down) => {
            down.preventDefault();
            select();
            // Where on the sticker it was picked up.
            const start = el.getBoundingClientRect();
            const grab = { x: down.clientX - start.left, y: down.clientY - start.top };
            follow((e) => {
                const next = areaAt(e.clientX, e.clientY, el);
                if (next && next !== s.area) enter(next);
                moveTo(e.clientX - grab.x, e.clientY - grab.y);
            });
        });
        handle.addEventListener("pointerdown", (down) => {
            down.preventDefault();
            down.stopPropagation();
            const box = el.getBoundingClientRect();
            const span = (e: PointerEvent) => [e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2];
            const [x0, y0] = span(down);
            const from = { size: s.size, turn: s.turn };
            follow((e) => {
                const [x, y] = span(e);
                shape(from.size * (Math.hypot(x, y) / Math.hypot(x0, y0)), from.turn + ((Math.atan2(y, x) - Math.atan2(y0, x0)) * 180) / Math.PI);
            });
        });
        el.addEventListener("keydown", (e) => {
            if (e.target !== el) return;
            const by: Record<string, [number, number]> = { ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] };
            if (by[e.key]) {
                const [dx, dy] = by[e.key];
                // Past the edge of an area: on to the next one.
                const past = (dy < 0 && s.y === 0) || (dy > 0 && s.y === 1) || (dx < 0 && s.x === 0) || (dx > 0 && s.x === 1);
                const next: StickerArea = dy < 0 ? "top" : dx > 0 ? "right" : "bottom";
                if (past && next !== s.area && fits(next, el)) {
                    enter(next);
                    el.focus();
                } else move(s.x + dx, s.y + dy);
            } else if (e.key === "+" || e.key === "=") shape(s.size + 0.1, s.turn);
            else if (e.key === "-") shape(s.size - 0.1, s.turn);
            else if (e.key === "r") shape(s.size, s.turn + 10);
            else if (e.key === "R") shape(s.size, s.turn - 10);
            else if (e.key === "Delete" || e.key === "Backspace") remove();
            else return;
            e.preventDefault();
        });
        el.addEventListener("focus", select);

        place(item);
        if (point) moveTo(point.x - el.offsetWidth / 2, point.y - el.offsetHeight / 2);
        if (!saved) select();
        tally();
        settle();
    }

    /* ── Off the strip: tap one, or drag it onto the card ── */

    for (const button of picks) {
        const motif = button.dataset.motif!;
        let dragged = false;
        button.addEventListener("pointerdown", (down) => {
            if (down.button !== 0 || button.disabled) return;
            dragged = false;
            let ghost: HTMLElement | undefined;
            const step = (e: PointerEvent) => {
                if (e.pointerId !== down.pointerId) return;
                if (!ghost && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < DRAG_SLOP) return;
                if (!ghost) {
                    dragged = true;
                    on.use();
                    ghost = document.createElement("div");
                    ghost.className = "postcard-ghost";
                    ghost.style.inlineSize = ghost.style.blockSize = `${STICKER * em()}px`;
                    ghost.append(button.querySelector("svg")!.cloneNode(true));
                    document.body.append(ghost);
                }
                ghost.style.translate = `calc(${e.clientX}px - 50%) calc(${e.clientY}px - 50%)`;
            };
            const end = (e: PointerEvent) => {
                if (e.pointerId !== down.pointerId) return;
                removeEventListener("pointermove", step);
                removeEventListener("pointerup", end);
                removeEventListener("pointercancel", end);
                ghost?.remove();
                // A cancelled touch turned into a scroll of the strip.
                if (ghost && e.type === "pointerup") add(motif, { x: e.clientX, y: e.clientY });
            };
            addEventListener("pointermove", step);
            addEventListener("pointerup", end);
            addEventListener("pointercancel", end);
        });
        button.addEventListener("click", (e) => {
            if (!dragged || e.detail === 0) add(motif);
            dragged = false;
        });
    }

    document.addEventListener("pointerdown", (e) => {
        if (!(e.target as Element).closest(".pc-sticker, [data-motif]")) deselect();
    });

    // Also runs when the font arrives or the width changes.
    const observer = new ResizeObserver(settle);
    observer.observe(stage);
    observer.observe(text);
    settle();

    return {
        settle,
        stickers: () => items.map((i) => i.s),
        restore: (saved: PostcardSticker[]) => saved.forEach((s) => add(s.motif, undefined, s)),
    };
}
