// Label Leaders
// When an edge label has been dragged off its edge (js/graph/label-drag.js), a thin dashed line in the
// edge's color joins the label to a dot on its own edge, at the last spot the label touched it, so it's
// clear which edge it names.

const LabelLeaders = (() => {

    const SVG = "http://www.w3.org/2000/svg";
    const TOUCH_PADDING = 3;
    const DOT_RADIUS = 3;
    const LINE_WIDTH = 1.5;
    const DASHES = [4, 3];


    function svgElement(name, attributes) {
        const element = document.createElementNS(SVG, name);
        Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
        return element;
    }


    // Geometry (graph units)

    function inside(point, box) {
        return point.x >= box.x1 && point.x <= box.x2 && point.y >= box.y1 && point.y <= box.y2;
    }


    function segmentsCross(a, b, c, d) {
        const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
        return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
    }


    // Whether the line from a to b passes through the box.
    function segmentTouchesBox(a, b, box) {
        if (inside(a, box) || inside(b, box)) {
            return true;
        }

        const corners = [
            { x: box.x1, y: box.y1 }, { x: box.x2, y: box.y1 },
            { x: box.x2, y: box.y2 }, { x: box.x1, y: box.y2 },
        ];

        return corners.some((corner, index) => segmentsCross(a, b, corner, corners[(index + 1) % 4]));
    }


    function padded(box, padding) {
        return { x1: box.x1 - padding, y1: box.y1 - padding, x2: box.x2 + padding, y2: box.y2 + padding };
    }


    function centerOf(box) {
        return { x: (box.x1 + box.x2) / 2, y: (box.y1 + box.y2) / 2 };
    }


    // Where the line from point (outside the box) toward the box's center enters the box, so the line
    // aims at the label's center without covering its text.
    function borderToward(point, box) {
        const center = centerOf(box);
        const step = { x: center.x - point.x, y: center.y - point.y };
        let entry = 0;

        for (const [axis, low, high] of [["x", box.x1, box.x2], ["y", box.y1, box.y2]]) {
            if (point[axis] < low || point[axis] > high) {
                const side = point[axis] < low ? low : high;
                entry = Math.max(entry, (side - point[axis]) / step[axis]);
            }
        }

        return { x: point.x + step.x * entry, y: point.y + step.y * entry };
    }


    function pointAlong(a, b, t) {
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }


    // How far along a to b (0 to 1) the point closest to p is.
    function closestFraction(a, b, p) {
        const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
        const t = length === 0 ? 0.5 : ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / length;
        return Math.min(Math.max(t, 0), 1);
    }


    function labelBox(edge) {
        return edge.visible() && edge.style("label") !== "" ? edge.boundingBox(LabelDrag.LABEL_BOX) : null;
    }


    // Where along the edge (0 = source, 1 = target) its label touches it, or null when it is off the edge.
    function touchingSpot(edge) {
        const box = labelBox(edge);
        const a = edge.sourceEndpoint();
        const b = edge.targetEndpoint();

        if (!box || box.w === 0 || !segmentTouchesBox(a, b, padded(box, TOUCH_PADDING))) {
            return null;
        }

        return closestFraction(a, b, centerOf(box));
    }


    // The label box and the anchor on the edge, or null when the label sits on its edge.
    function leaderFor(edge) {
        const box = labelBox(edge);

        if (!LabelDrag.isMoved(edge) || !box || box.w === 0 || touchingSpot(edge) !== null) {
            return null;
        }

        const anchor = pointAlong(edge.sourceEndpoint(), edge.targetEndpoint(), LabelDrag.anchorOf(edge));
        return { anchor, end: borderToward(anchor, box), color: edge.style("line-color") };
    }


    // Every leader line to draw, in graph units.
    function leadersOf(cy) {
        return cy.edges().map(leaderFor).filter(leader => leader !== null);
    }


    // Drawing on the canvas

    function create(cy, svg) {
        let drawScheduled = false;


        function rendered(point) {
            const zoom = cy.zoom();
            const pan = cy.pan();
            return { x: point.x * zoom + pan.x, y: point.y * zoom + pan.y };
        }


        function drawLeader(leader) {
            const anchor = rendered(leader.anchor);
            const end = rendered(leader.end);

            svg.append(svgElement("line", {
                "x1": anchor.x,
                "y1": anchor.y,
                "x2": end.x,
                "y2": end.y,
                "stroke": leader.color,
                "stroke-width": LINE_WIDTH,
                "stroke-dasharray": DASHES.join(" "),
            }));

            svg.append(svgElement("circle", { "cx": anchor.x, "cy": anchor.y, "r": DOT_RADIUS, "fill": leader.color }));
        }


        function draw() {
            drawScheduled = false;
            svg.replaceChildren();
            leadersOf(cy).forEach(drawLeader);
        }


        function scheduleDraw() {
            if (!drawScheduled) {
                drawScheduled = true;
                requestAnimationFrame(draw);
            }
        }


        cy.on("render", scheduleDraw);
    }


    // Drawing on a saved picture
    // toImage turns a point in graph units into the picture's pixels; scale is pixels per graph unit.

    function paint(context, cy, toImage, scale) {
        leadersOf(cy).forEach(leader => {
            const anchor = toImage(leader.anchor);
            const end = toImage(leader.end);

            context.strokeStyle = leader.color;
            context.fillStyle = leader.color;
            context.lineWidth = LINE_WIDTH * scale;
            context.setLineDash(DASHES.map(length => length * scale));

            context.beginPath();
            context.moveTo(anchor.x, anchor.y);
            context.lineTo(end.x, end.y);
            context.stroke();

            context.beginPath();
            context.arc(anchor.x, anchor.y, DOT_RADIUS * scale, 0, 2 * Math.PI);
            context.fill();
        });
    }


    return { create, touchingSpot, paint };

})();
