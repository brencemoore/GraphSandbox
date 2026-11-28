// Label Leaders
// When an edge label has been dragged off its edge (js/graph/label-drag.js), a thin dashed line in the
// edge's color joins the label to a dot on its own edge, at the last spot the label touched it, so it's
// clear which edge it names.

const LabelLeaders = (() => {

    const SVG = "http://www.w3.org/2000/svg";
    const TOUCH_PADDING = 3;
    const DOT_RADIUS = 3;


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


    function nearestPointOnBox(point, box) {
        return { x: Math.min(Math.max(point.x, box.x1), box.x2), y: Math.min(Math.max(point.y, box.y1), box.y2) };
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

        return closestFraction(a, b, { x: (box.x1 + box.x2) / 2, y: (box.y1 + box.y2) / 2 });
    }


    // The label box and the anchor on the edge, or null when the label sits on its edge.
    function leaderFor(edge) {
        const offset = LabelDrag.offsetOf(edge);
        const box = labelBox(edge);

        if ((offset.x === 0 && offset.y === 0) || !box || box.w === 0 || touchingSpot(edge) !== null) {
            return null;
        }

        const anchor = pointAlong(edge.sourceEndpoint(), edge.targetEndpoint(), LabelDrag.anchorOf(edge));
        return { anchor, end: nearestPointOnBox(anchor, box), color: edge.style("line-color") };
    }


    // Drawing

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
                "stroke-width": 1.5,
                "stroke-dasharray": "4 3",
            }));

            svg.append(svgElement("circle", { "cx": anchor.x, "cy": anchor.y, "r": DOT_RADIUS, "fill": leader.color }));
        }


        function draw() {
            drawScheduled = false;
            svg.replaceChildren();
            cy.edges().forEach(edge => {
                const leader = leaderFor(edge);

                if (leader) {
                    drawLeader(leader);
                }
            });
        }


        function scheduleDraw() {
            if (!drawScheduled) {
                drawScheduled = true;
                requestAnimationFrame(draw);
            }
        }


        cy.on("render", scheduleDraw);
    }


    return { create, touchingSpot };

})();
