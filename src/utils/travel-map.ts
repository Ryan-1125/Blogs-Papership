import { isArchiveUnlocked, listenForArchiveCode } from "./private-posts";

type Point = { x: number; y: number };

// Merge the nearest pair first, then check the new center against its neighbors.
function groupCities<T extends Point>(cities: T[], density: number) {
    const groups = cities.map(p => ({ x: p.x, y: p.y, members: [p] }));
    while (groups.length > 1) {
        let closest = Infinity;
        let pair: [number, number] | undefined;
        for (const [i, a] of groups.entries()) {
            for (let j = i + 1; j < groups.length; j++) {
                const b = groups[j];
                const gap = Math.hypot(a.x - b.x, a.y - b.y) * density;
                const limit = (a.members.length > 1 ? 16 : 11) + (b.members.length > 1 ? 16 : 11);
                if (gap < limit && gap < closest) {
                    closest = gap;
                    pair = [i, j];
                }
            }
        }
        if (!pair) break;
        const [i, j] = pair;
        const a = groups[i];
        const [b] = groups.splice(j, 1);
        const weight = b.members.length / (a.members.length + b.members.length);
        a.x += (b.x - a.x) * weight;
        a.y += (b.y - a.y) * weight;
        a.members.push(...b.members);
    }
    return groups;
}

class TravelFootprints extends HTMLElement {
    private flight = 0;
    private mapResize?: ResizeObserver;
    private archiveEvents?: AbortController;
    private stopArchiveCode?: () => void;

    disconnectedCallback() {
        cancelAnimationFrame(this.flight);
        this.mapResize?.disconnect();
        this.archiveEvents?.abort();
        this.stopArchiveCode?.();
    }

    connectedCallback() {
        const markers = [...this.querySelectorAll<SVGAElement>(".map-marker")];
        const cityCount = this.querySelector<HTMLElement>("[data-city-count]");
        const layoutLabels = this.setupMap(markers);
        const syncArchive = () => {
            const unlocked = isArchiveUnlocked();
            this.toggleAttribute("data-archive-locked", !unlocked);
            if (cityCount) cityCount.textContent = String(markers.filter(marker => unlocked || !marker.hasAttribute("data-private")).length);
            layoutLabels?.();
        };
        this.archiveEvents = new AbortController();
        const { signal } = this.archiveEvents;
        window.addEventListener("papership:archive-visibility-change", syncArchive, { signal });
        window.addEventListener("pageshow", syncArchive, { signal });
        // The helper updates session storage and emits the visibility event above.
        this.stopArchiveCode = listenForArchiveCode(() => {});
        syncArchive();
    }

    setupMap(markers: SVGAElement[]) {
        const viewport = this.querySelector<HTMLElement>("[data-viewport]");
        const map = this.querySelector<SVGSVGElement>("[data-map]");
        const camera = this.querySelector<SVGGElement>("[data-camera]");
        const controls = this.querySelector<HTMLElement>("[data-controls]");
        const zoomIn = controls?.querySelector<HTMLButtonElement>('[data-zoom="in"]');
        const zoomOut = controls?.querySelector<HTMLButtonElement>('[data-zoom="out"]');
        const reset = controls?.querySelector<HTMLButtonElement>('[data-zoom="reset"]');
        const random = controls?.querySelector<HTMLButtonElement>('[data-zoom="random"]');
        const result = this.querySelector<HTMLElement>("[data-random-result]");
        if (!viewport || !map || !camera || !controls || !zoomIn || !zoomOut || !reset || !random || !result) return;

        const { width, height } = map.viewBox.baseVal;
        const maximumZoom = 16;
        let scale = 1;
        let x = 0;
        let y = 0;

        const provinces = [...map.querySelectorAll<SVGTextElement>(".map-place")];
        const pins = markers.map(marker => ({
            marker, x: Number(marker.dataset.x), y: Number(marker.dataset.y),
            label: marker.querySelector<SVGTextElement>(".map-city")!,
            cluster: marker.parentElement!.querySelector<SVGGElement>(".map-cluster")!,
        }));
        const visiblePins = () => pins.filter(p => !this.hasAttribute("data-archive-locked") || !p.marker.hasAttribute("data-private"));
        let selected: typeof pins[number] | undefined;
        const select = (pin?: typeof pins[number]) => {
            selected?.marker.removeAttribute("data-selected");
            selected = pin;
            pin?.marker.setAttribute("data-selected", "");
            result.textContent = pin ? "随机选中：" + pin.label.textContent : "";
        };
        // Reserve screen space for dots, then city names, then province names.
        let lastDensity = 0;
        const layoutLabels = () => {
            const density = map.clientWidth * scale / width;
            if (!density) return;
            lastDensity = density;
            const pinSize = Math.max(.82, Math.min(1, map.clientWidth / width));
            map.style.setProperty("--pin-scale", String(pinSize / density));
            const visible = visiblePins();
            random.disabled = !visible.length;
            if (selected && !visible.includes(selected)) {
                stopFlight();
                select();
            }
            const cityNames = new Set(visible.map(p => p.label.textContent));
            const groups = groupCities(visible, density / pinSize);
            const occupied = groups.map(g => {
                const radius = g.members.length > 1 ? 16 : 10;
                return { x: g.x * density, y: g.y * density, w: radius, h: radius };
            });
            for (const pin of pins) {
                pin.cluster.setAttribute("display", "none");
                pin.cluster.removeAttribute("aria-label");
                pin.marker.setAttribute("display", "none");
            }
            for (const group of groups) {
                const [first] = group.members;
                if (group.members.length === 1) {
                    first.marker.removeAttribute("display");
                    continue;
                }
                const { cluster } = first;
                cluster.removeAttribute("display");
                cluster.setAttribute("transform", `translate(${group.x} ${group.y})`);
                cluster.setAttribute("aria-label", "放大查看" + group.members.map(p => p.label.textContent).join("、"));
                cluster.querySelector("text")!.textContent = String(group.members.length);
                const expand = () => {
                    select();
                    let target = scale;
                    do {
                        target = Math.min(maximumZoom, Math.max(2.5, target * 1.5));
                    } while (target < maximumZoom && groupCities(group.members, density * target / scale / pinSize).length < group.members.length);
                    viewport.focus({ preventScroll: true });
                    flyTo(target, group);
                };
                cluster.onclick = event => {
                    if (!moved || !event.detail) expand();
                };
                cluster.onkeydown = event => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    event.stopPropagation();
                    expand();
                };
            }
            const fits = (x: number, y: number, w: number, h: number) =>
                occupied.every(b => Math.abs(x - b.x) > w + b.w || Math.abs(y - b.y) > h + b.h);
            for (const pin of visible.sort((a, b) => Number(b === selected) - Number(a === selected))) {
                if (pin.marker.hasAttribute("display")) continue;
                const w = (pin.label.textContent!.length * (pin === selected ? 8.5 : 7) + 3) * pinSize;
                const px = pin.x * density;
                const py = pin.y * density;
                const offset = density >= .85 && scale >= 1.5
                    ? [-21, 21].find(dy => fits(px, py + dy, w, 9)) : undefined;
                pin.label.toggleAttribute("data-visible", offset !== undefined);
                pin.label.setAttribute("y", String((offset ?? -21) / pinSize + 5));
                if (offset !== undefined) occupied.push({ x: px, y: py + offset, w, h: 9 });
            }
            for (const label of provinces) {
                const px = Number(label.getAttribute("x")) * density;
                const py = Number(label.getAttribute("y")) * density;
                const length = label.textContent!.length;
                const size = Math.min(15, Number(label.dataset.space) * density / length);
                const w = size * length / 2 + 3;
                const h = size / 2 + 2;
                const show = size >= 10 && !cityNames.has(label.textContent) && fits(px, py, w, h);
                label.toggleAttribute("data-visible", show);
                if (show) {
                    label.style.fontSize = String(size / density) + "px";
                    occupied.push({ x: px, y: py, w, h });
                }
            }
        };
        const draw = () => {
            x = Math.min(0, Math.max(width * (1 - scale), x));
            y = Math.min(0, Math.max(height * (1 - scale), y));
            camera.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
            if (lastDensity !== map.clientWidth * scale / width) layoutLabels();
            zoomIn.disabled = scale >= maximumZoom;
            zoomOut.disabled = reset.disabled = scale <= 1;
        };
        const toMap = (clientX: number, clientY: number) => {
            const matrix = map.getScreenCTM();
            return matrix ? new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse()) : new DOMPoint();
        };
        const center = new DOMPoint(width / 2, height / 2);
        const stopFlight = () => cancelAnimationFrame(this.flight);
        const flyTo = (target: number, point: Point) => {
            stopFlight();
            const initial = { scale, x, y };
            const startTime = performance.now();
            const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 520;
            const frame = (now: number) => {
                const t = duration ? Math.min(1, Math.max(0, (now - startTime) / duration)) : 1;
                const progress = t * t * (3 - 2 * t);
                scale = initial.scale + (target - initial.scale) * progress;
                x = initial.x + (center.x - point.x * target - initial.x) * progress;
                y = initial.y + (center.y - point.y * target - initial.y) * progress;
                draw();
                if (t < 1) this.flight = requestAnimationFrame(frame);
            };
            frame(startTime);
        };
        const zoom = (next: number, before = center, after = before) => {
            stopFlight();
            const previous = scale;
            scale = Math.min(maximumZoom, Math.max(1, next));
            x = after.x - (before.x - x) * scale / previous;
            y = after.y - (before.y - y) * scale / previous;
            draw();
        };

        zoomIn.onclick = () => zoom(scale * 1.5);
        zoomOut.onclick = () => zoom(scale / 1.5);
        const showNation = () => {
            select();
            flyTo(1, center);
        };
        reset.onclick = showNation;
        random.onclick = () => {
            const visible = visiblePins();
            const choices = visible.filter(pin => visible.length === 1 || pin !== selected);
            const pin = choices[Math.floor(Math.random() * choices.length)];
            if (!pin) return;
            select(pin);
            const nearest = Math.min(...visible.filter(p => p !== pin).map(p => Math.hypot(p.x - pin.x, p.y - pin.y)));
            const target = Math.min(maximumZoom, Math.max(4, 40 * width / (map.clientWidth * nearest)));
            layoutLabels();
            flyTo(target, pin);
        };
        viewport.tabIndex = 0;
        const resize = new ResizeObserver(draw);
        resize.observe(map);
        this.mapResize = resize;
        draw();

        viewport.onkeydown = (event) => {
            if (event.target !== viewport) return;
            stopFlight();
            switch (event.key) {
                case "+": case "=": zoom(scale * 1.5); break;
                case "-": zoom(scale / 1.5); break;
                case "Home": showNation(); break;
                case "ArrowLeft": x += 45; break;
                case "ArrowRight": x -= 45; break;
                case "ArrowUp": y += 45; break;
                case "ArrowDown": y -= 45; break;
                default: return;
            }
            event.preventDefault();
            draw();
        };

        map.onwheel = (event) => {
            event.preventDefault();
            zoom(scale * Math.exp(-event.deltaY * (event.deltaMode === 1 ? .035 : .002)), toMap(event.clientX, event.clientY));
        };

        let moved = false;
        let start: DOMPoint | undefined;
        const drag = (previous: DOMPoint, point: DOMPoint) => {
            if (!moved && start && Math.hypot(point.x - start.x, point.y - start.y) * map.clientWidth / width < 5) return false;
            moved = true;
            x += point.x - previous.x;
            y += point.y - previous.y;
            draw();
            return true;
        };

        // Track both fingers even when one starts on a city link inside the SVG.
        const touches = (event: TouchEvent) => Array.from(event.touches)
            .filter(t => map.contains(t.target as Node)).slice(0, 2).map(t => toMap(t.clientX, t.clientY));
        const distance = ([a, b]: DOMPoint[]) => Math.hypot(a.x - b.x, a.y - b.y);
        const midpoint = ([a, b]: DOMPoint[]) => new DOMPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
        let previous: DOMPoint[] = [];
        const rebase = (event: TouchEvent) => {
            stopFlight();
            if (!previous.length) moved = false;
            previous = touches(event);
            start = previous[0];
            if (previous.length > 1) moved = true;
        };
        map.ontouchstart = map.ontouchend = map.ontouchcancel = rebase;
        map.ontouchmove = (event) => {
            const points = touches(event);
            if (!points.length || previous.length !== points.length) return rebase(event);
            if (points.length === 1) {
                if (!drag(previous[0], points[0])) return;
            } else {
                const from = distance(previous);
                if (from > 0) zoom(scale * distance(points) / from, midpoint(previous), midpoint(points));
            }
            if (event.cancelable) event.preventDefault();
            previous = points;
        };

        let pointer: number | undefined;
        let last: DOMPoint;
        map.onpointerdown = (event) => {
            if (event.pointerType === "touch" || event.button !== 0) return;
            stopFlight();
            pointer = event.pointerId;
            moved = false;
            last = start = toMap(event.clientX, event.clientY);
        };
        map.onpointermove = (event) => {
            if (pointer !== event.pointerId) return;
            const point = toMap(event.clientX, event.clientY);
            if (!drag(last, point)) return;
            last = point;
            if (!map.hasPointerCapture(pointer)) map.setPointerCapture(pointer);
        };
        const release = (event: PointerEvent) => {
            if (pointer !== event.pointerId) return;
            pointer = undefined;
        };
        map.onpointerup = map.onpointercancel = map.onlostpointercapture = release;
        map.onpointerleave = event => {
            if (!map.hasPointerCapture(event.pointerId)) release(event);
        };
        map.onclick = (event) => {
            if (moved && event.detail > 0) event.preventDefault();
            moved = false;
        };
        return layoutLabels;
    }
}

customElements.define("travel-footprints", TravelFootprints);
