// Label Drag
// With the select tool, an edge label can be dragged away from its edge (for example to keep it clear
// of other edges); double-clicking it puts it back. The offset from the edge's middle is kept in the
// edge's labelDx / labelDy data, so undo, saving and opening keep it. labelT is the last spot along the
// edge (0 = source, 1 = target) where the label touched it; the leader line (js/graph/label-leaders.js)
// points there. While dragging, both live in the edge's scratch so the graph only changes once, on release.

const LabelDrag = (() => {

    const CLICK_DISTANCE = 4;
    const HIT_PADDING = 2;

    const LABEL_BOX = { includeNodes: false, includeEdges: false, includeLabels: true, includeOverlays: false };


    const MIDDLE = 0.5;


    function offsetOf(edge) {
        return edge.scratch("labelDrag") ?? { x: Number(edge.data("labelDx")) || 0, y: Number(edge.data("labelDy")) || 0 };
    }


    function anchorOf(edge) {
        return edge.scratch("labelAnchor") ?? edge.data("labelT") ?? MIDDLE;
    }


    // Writes the offset and anchor to the edge's data, telling graph-change listeners it is only a label move.
    function setLabel(cy, edge, offset, anchor) {
        cy.scratch("labelMove", true);
        edge.data({ labelDx: offset.x, labelDy: offset.y, labelT: anchor });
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
            drag.edge.scratch("labelDrag", { x: drag.startOffset.x + dx / zoom, y: drag.startOffset.y + dy / zoom });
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
            const offset = edge.scratch("labelDrag");
            const anchor = edge.scratch("labelAnchor");
            drag = null;
            edge.removeScratch("labelDrag");
            edge.removeScratch("labelAnchor");

            if (!moved) {
                return;
            }

            history.record(before);
            setLabel(cy, edge, { x: Math.round(offset.x), y: Math.round(offset.y) }, Math.round(anchor * 1000) / 1000);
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
            const offset = edge && offsetOf(edge);

            if (offset && (offset.x !== 0 || offset.y !== 0)) {
                event.stopPropagation();
                history.record();
                setLabel(cy, edge, { x: 0, y: 0 }, null);
            }
        }


        // Capture-phase listeners on the area run before Cytoscape's own listeners on the canvas.
        area.addEventListener("pointerdown", onPointerDown, true);
        area.addEventListener("mousedown", blockWhileDragging, true);
        area.addEventListener("touchstart", blockWhileDragging, { capture: true, passive: true });
        area.addEventListener("dblclick", onDoubleClick, true);
    }


    // For the canvas style: the label's offset from the edge's middle, in graph units.
    function styleOffset(axis) {
        return edge => offsetOf(edge)[axis];
    }


    // Moving a label changes the edge's data but not the graph; listeners that redo work on graph changes skip it.
    function isLabelMove(cy) {
        return cy.scratch("labelMove") === true;
    }


    return { create, styleOffset, isLabelMove, offsetOf, anchorOf, LABEL_BOX };

})();
