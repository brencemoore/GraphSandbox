// Label Drag
// With the select tool, an edge label can be dragged away from its edge (for example to keep it clear
// of other edges); double-clicking it puts it back. Its spot is kept relative to the edge, so it turns
// and stretches with the edge when nodes move: labelAlong is how far along the edge it is (0 = source,
// 1 = target) and labelAcross how far it is to one side, in graph units. labelT is the last spot along
// the edge where the label touched it; the leader line (js/graph/label-leaders.js) points there.
// All three are edge data, so undo, saving and opening keep them; while dragging they live in the
// edge's scratch so the graph only changes once, on release.

const LabelDrag = (() => {

    const CLICK_DISTANCE = 4;
    const HIT_PADDING = 2;
    const MIDDLE = 0.5;

    const LABEL_BOX = { includeNodes: false, includeEdges: false, includeLabels: true, includeOverlays: false };


    // Edge Frame
    // Measured between the node centers: the edge's start, its length, and unit vectors along and across it.

    function frameOf(edge) {
        const start = edge.source().position();
        const end = edge.target().position();
        const length = Math.hypot(end.x - start.x, end.y - start.y);
        const along = length === 0 ? { x: 1, y: 0 } : { x: (end.x - start.x) / length, y: (end.y - start.y) / length };

        return { start, length, along, across: { x: -along.y, y: along.x } };
    }


    // Where the label sits relative to its edge, or null when it is on the edge's middle.
    function spotOf(edge) {
        const along = edge.scratch("labelDrag")?.along ?? edge.data("labelAlong");
        return along == null ? null : { along, across: edge.scratch("labelDrag")?.across ?? edge.data("labelAcross") ?? 0 };
    }


    function isMoved(edge) {
        return spotOf(edge) !== null;
    }


    // The label's distance from the edge's middle, in graph units (what Cytoscape's text margins take).
    function offsetOf(edge) {
        const spot = spotOf(edge);

        if (!spot) {
            return { x: 0, y: 0 };
        }

        const { length, along, across } = frameOf(edge);
        const distance = (spot.along - MIDDLE) * length;

        return {
            x: along.x * distance + across.x * spot.across,
            y: along.y * distance + across.y * spot.across,
        };
    }


    // The spot relative to the edge for a label that is offset from the edge's middle.
    function spotFor(edge, offset) {
        const { length, along, across } = frameOf(edge);
        const distance = offset.x * along.x + offset.y * along.y;

        return {
            along: length === 0 ? MIDDLE : MIDDLE + distance / length,
            across: offset.x * across.x + offset.y * across.y,
        };
    }


    function anchorOf(edge) {
        return edge.scratch("labelAnchor") ?? edge.data("labelT") ?? MIDDLE;
    }


    // Writes the label's spot to the edge's data, telling graph-change listeners it is only a label move.
    function setLabel(cy, edge, spot, anchor) {
        cy.scratch("labelMove", true);
        edge.data({ labelAlong: spot?.along ?? null, labelAcross: spot?.across ?? null, labelT: anchor });
        cy.scratch("labelMove", false);
    }


    // area is the element around the canvas; isEnabled says whether the select tool is active.
    function create(cy, area, history, isEnabled) {
        let drag = null;


        function pointerPosition(event) {
            const bounds = cy.container().getBoundingClientRect();
            return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
        }


        // The topmost edge whose label is under the pointer.
        function labelAt(position) {
            const hits = cy.edges().filter(edge => {
                if (!edge.visible() || edge.style("label") === "") {
                    return false;
                }

                const box = edge.renderedBoundingBox(LABEL_BOX);
                return position.x >= box.x1 - HIT_PADDING && position.x <= box.x2 + HIT_PADDING
                    && position.y >= box.y1 - HIT_PADDING && position.y <= box.y2 + HIT_PADDING;
            });

            return hits.length > 0 ? hits[hits.length - 1] : null;
        }


        function select(edge, event) {
            if (!event.shiftKey) {
                cy.elements().not(edge).unselect();
            }

            edge.select();
        }


        // Dragging

        function onPointerDown(event) {
            if (!event.isPrimary || event.button !== 0 || !isEnabled()) {
                return;
            }

            const edge = labelAt(pointerPosition(event));

            if (!edge) {
                return;
            }

            event.stopPropagation();
            event.preventDefault();

            drag = { edge, start: pointerPosition(event), startOffset: offsetOf(edge), moved: false, before: history.snapshot() };
            edge.scratch("labelAnchor", LabelLeaders.touchingSpot(edge) ?? anchorOf(edge));
            select(edge, event);

            window.addEventListener("pointermove", onPointerMove);
            window.addEventListener("pointerup", onPointerUp, { once: true });
            window.addEventListener("pointercancel", onPointerUp, { once: true });
        }


        function onPointerMove(event) {
            const position = pointerPosition(event);
            const dx = position.x - drag.start.x;
            const dy = position.y - drag.start.y;

            if (!drag.moved && Math.hypot(dx, dy) < CLICK_DISTANCE) {
                return;
            }

            drag.moved = true;

            const zoom = cy.zoom();
            const offset = { x: drag.startOffset.x + dx / zoom, y: drag.startOffset.y + dy / zoom };
            drag.edge.scratch("labelDrag", spotFor(drag.edge, offset));
            drag.edge.updateStyle();

            const spot = LabelLeaders.touchingSpot(drag.edge);

            if (spot !== null) {
                drag.edge.scratch("labelAnchor", spot);
            }
        }


        function onPointerUp() {
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", onPointerUp);
            window.removeEventListener("pointercancel", onPointerUp);

            const { edge, moved, before } = drag;
            const spot = edge.scratch("labelDrag");
            const anchor = edge.scratch("labelAnchor");
            drag = null;
            edge.removeScratch("labelDrag");
            edge.removeScratch("labelAnchor");

            if (!moved) {
                return;
            }

            history.record(before);
            setLabel(cy, edge, { along: round(spot.along, 4), across: round(spot.across, 1) }, round(anchor, 3));
        }


        // Cytoscape starts its own drag (box selection or panning) on mousedown or touchstart; while a
        // label is grabbed, those never reach it.
        function blockWhileDragging(event) {
            if (drag) {
                event.stopPropagation();
            }
        }


        function onDoubleClick(event) {
            if (!isEnabled()) {
                return;
            }

            const edge = labelAt(pointerPosition(event));

            if (edge && isMoved(edge)) {
                event.stopPropagation();
                history.record();
                setLabel(cy, edge, null, null);
            }
        }


        // Cytoscape only works out style values again when an element's own data changes, so moved
        // labels are recomputed when their edge's nodes move.
        function onNodeMove(event) {
            event.target.connectedEdges().filter(isMoved).forEach(edge => edge.updateStyle());
        }


        // Capture-phase listeners on the area run before Cytoscape's own listeners on the canvas.
        area.addEventListener("pointerdown", onPointerDown, true);
        area.addEventListener("mousedown", blockWhileDragging, true);
        area.addEventListener("touchstart", blockWhileDragging, { capture: true, passive: true });
        area.addEventListener("dblclick", onDoubleClick, true);
        cy.on("position", "node", onNodeMove);
    }


    function round(value, decimals) {
        const scale = 10 ** decimals;
        return Math.round(value * scale) / scale;
    }


    // For the canvas style: the label's offset from the edge's middle, in graph units.
    function styleOffset(axis) {
        return edge => offsetOf(edge)[axis];
    }


    // Moving a label changes the edge's data but not the graph; listeners that redo work on graph changes skip it.
    function isLabelMove(cy) {
        return cy.scratch("labelMove") === true;
    }


    return { create, styleOffset, isLabelMove, isMoved, anchorOf, LABEL_BOX };

})();
