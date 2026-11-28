// Graph Canvas
// Creates a Cytoscape instance and owns its styling and viewport controls (one per workspace).

const GraphCanvas = (() => {

    const ZOOM_STEP = 1.35;
    const FIT_PADDING = 60;
    const MAX_FIT_ZOOM = 1;
    const GRID_SIZE = 24;
    const WHEEL_ZOOM_SPEED = 0.003;
    const LINE_HEIGHT = 33;


    // Styling

    function cssVariable(name) {
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }


    // Colors come from CSS variables so the graph follows the light/dark theme.
    function themeColors() {
        return {
            background: cssVariable("--bs-body-bg"),
            foreground: cssVariable("--bs-emphasis-color"),
            text: cssVariable("--bs-body-color"),
            edge: cssVariable("--bs-secondary-color"),
            accent: cssVariable("--gs-accent"),
            accentHover: cssVariable("--gs-accent-hover"),
            accentSubtle: cssVariable("--gs-accent-subtle"),
            source: cssVariable("--bs-primary"),
            current: cssVariable("--bs-warning"),
            currentSubtle: cssVariable("--bs-warning-bg-subtle"),
            visited: cssVariable("--bs-info"),
            visitedSubtle: cssVariable("--bs-info-bg-subtle"),
            path: cssVariable("--bs-success"),
            pathSubtle: cssVariable("--bs-success-bg-subtle"),
            rejected: cssVariable("--bs-danger"),
            rejectedSubtle: cssVariable("--bs-danger-bg-subtle"),
        };
    }


    // A walkthrough (js/graph/step-view.js) can show its own edge label, kept in the edge's scratch.
    function edgeLabel(labelsVisible) {
        return edge => edge.scratch("stepLabel") ?? (labelsVisible ? GraphNaming.edgeLabel(edge) : "");
    }


    function baseStyles(colors, labelsVisible) {
        return [
            {
                selector: "node",
                style: {
                    "width": 36,
                    "height": 36,
                    "background-color": colors.background,
                    "border-width": 2,
                    "border-color": colors.foreground,
                    "label": labelsVisible ? "data(label)" : "",
                    "color": colors.text,
                    "font-size": 13,
                    "font-weight": 600,
                    "text-valign": "center",
                    "text-halign": "center",
                    "overlay-opacity": 0,
                },
            },
            {
                selector: "edge",
                style: {
                    "width": 2,
                    "line-color": colors.edge,
                    "curve-style": "straight",
                    "label": edgeLabel(labelsVisible),
                    "color": colors.text,
                    "font-size": 12,
                    "text-background-color": colors.background,
                    "text-background-opacity": 1,
                    "text-background-padding": 2,
                    "text-margin-x": LabelDrag.styleOffset("x"),
                    "text-margin-y": LabelDrag.styleOffset("y"),
                    "target-arrow-color": colors.edge,
                    "source-arrow-color": colors.edge,
                    "arrow-scale": 1.3,
                },
            },
            {
                selector: "edge[?directed]",
                style: {
                    "target-arrow-shape": "triangle",
                },
            },
        ];
    }


    // With directed edges on, an edge that goes both ways has an arrow at each end.
    function twoWayStyles(twoWayArrows) {
        if (!twoWayArrows) {
            return [];
        }

        return [
            {
                selector: "edge[!directed]",
                style: {
                    "source-arrow-shape": "triangle",
                    "target-arrow-shape": "triangle",
                },
            },
        ];
    }


    function selectionStyles(colors) {
        return [
            {
                selector: "node:selected",
                style: {
                    "border-width": 3,
                    "border-color": colors.accent,
                    "background-color": colors.accentSubtle,
                },
            },
            {
                selector: "edge:selected",
                style: {
                    "width": 3,
                    "line-color": colors.accent,
                    "target-arrow-color": colors.accent,
                    "source-arrow-color": colors.accent,
                },
            },
        ];
    }


    // Colored nodes (e.g. by the Fiedler vector) keep their fill when selected; hover still overrides it.
    function colorStyles() {
        return [
            {
                selector: "node.colored",
                style: {
                    "background-color": node => node.scratch("color").fill,
                    "color": node => node.scratch("color").text,
                },
            },
        ];
    }


    // Walkthroughs (js/graph/step-view.js): what is being looked at is yellow, what has been visited blue,
    // the route or result green and what is rejected red. Edges that cannot be used are dashed, endpoints
    // (a start, a source and sink) get a double border, and arrows show which way undirected edges carry flow.
    function edgeHighlight(color) {
        return {
            "width": 4,
            "line-color": color,
            "target-arrow-color": color,
            "source-arrow-color": color,
        };
    }


    function nodeHighlight(border, fill) {
        return {
            "border-width": 3,
            "border-color": border,
            "background-color": fill,
        };
    }


    function stepStyles(colors) {
        return [
            { selector: "node.step-visited", style: nodeHighlight(colors.visited, colors.visitedSubtle) },
            { selector: "node.step-path", style: nodeHighlight(colors.path, colors.pathSubtle) },
            { selector: "node.step-rejected", style: nodeHighlight(colors.rejected, colors.rejectedSubtle) },
            { selector: "node.step-current", style: nodeHighlight(colors.current, colors.currentSubtle) },
            { selector: "node.step-endpoint", style: { "border-width": 5, "border-style": "double" } },
            { selector: "edge.step-forward", style: { "target-arrow-shape": "triangle", "source-arrow-shape": "none" } },
            { selector: "edge.step-backward", style: { "target-arrow-shape": "none", "source-arrow-shape": "triangle" } },
            { selector: "edge.step-visited", style: edgeHighlight(colors.visited) },
            { selector: "edge.step-path", style: edgeHighlight(colors.path) },
            { selector: "edge.step-rejected", style: edgeHighlight(colors.rejected) },
            { selector: "edge.step-current", style: edgeHighlight(colors.current) },
            { selector: "edge.step-skipped", style: { ...edgeHighlight(colors.edge), "line-style": "dashed" } },
        ];
    }


    // Hovered and dragged nodes get a thick accent border and a dashed halo.
    function hoverStyles(colors) {
        return [
            {
                selector: "node.hovered, node:grabbed",
                style: {
                    "border-width": 4,
                    "border-color": colors.accent,
                    "background-color": colors.accentSubtle,
                    "outline-width": 1,
                    "outline-style": "dashed",
                    "outline-color": colors.accent,
                    "outline-opacity": 0.8,
                    "outline-offset": 8,
                },
            },
        ];
    }


    // While connecting: the source is filled with the accent, the hovered target is outlined in it.
    function connectStyles(colors) {
        return [
            {
                selector: "node.edge-source",
                style: {
                    "background-color": colors.accent,
                    "border-width": 2,
                    "border-color": colors.accentHover,
                    "color": "#fff",
                },
            },
            {
                selector: "node.edge-target",
                style: {
                    "border-width": 2.5,
                    "border-color": colors.accent,
                    "background-color": colors.accentSubtle,
                },
            },
        ];
    }


    function buildStyle(labelsVisible, twoWayArrows) {
        const colors = themeColors();
        return [
            ...baseStyles(colors, labelsVisible),
            ...twoWayStyles(twoWayArrows),
            ...selectionStyles(colors),
            ...colorStyles(),
            ...stepStyles(colors),
            ...hoverStyles(colors),
            ...connectStyles(colors),
        ];
    }


    // Instance

    function create(container) {
        let labelsVisible = true;
        let twoWayArrows = false;
        let snapping = false;

        const cy = cytoscape({
            container,
            style: buildStyle(labelsVisible, twoWayArrows),
            layout: { name: "preset" },
            minZoom: 0.2,
            maxZoom: 4,
        });


        // Styling

        function refreshStyle() {
            cy.style(buildStyle(labelsVisible, twoWayArrows));
        }


        function setLabelsVisible(visible) {
            labelsVisible = visible;
            refreshStyle();
        }


        function setTwoWayArrows(visible) {
            twoWayArrows = visible;
            refreshStyle();
        }


        // colors maps node ids to { fill, text }; nodes left out, or null for all, get the normal style.
        function setNodeColors(colors) {
            cy.batch(() => {
                cy.nodes().forEach(node => {
                    const color = colors?.get(node.id());

                    if (color) {
                        node.scratch("color", color);
                    }

                    node.toggleClass("colored", Boolean(color));
                });

                cy.nodes(".colored").updateStyle();
            });
        }


        // Grid

        function setGridVisible(visible) {
            container.classList.toggle("show-grid", visible);
        }


        function setSnapToGrid(enabled) {
            snapping = enabled;
        }


        // The grid's dots sit in the middle of each square, so positions snap to those centers.
        function snapPosition(position) {
            if (!snapping) {
                return position;
            }

            const snap = value => Math.round((value - GRID_SIZE / 2) / GRID_SIZE) * GRID_SIZE + GRID_SIZE / 2;
            return { x: snap(position.x), y: snap(position.y) };
        }


        // Moves the dot grid with the graph so it feels attached to the canvas.
        function syncGrid() {
            const size = GRID_SIZE * cy.zoom();
            const pan = cy.pan();

            container.style.backgroundSize = `${size}px ${size}px`;
            container.style.backgroundPosition = `${pan.x}px ${pan.y}px`;
        }


        // Viewport

        function zoomBy(factor) {
            cy.zoom({
                level: cy.zoom() * factor,
                renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
            });
        }


        function zoomIn() {
            zoomBy(ZOOM_STEP);
        }


        function zoomOut() {
            zoomBy(1 / ZOOM_STEP);
        }


        function zoomPercent() {
            return Math.round(cy.zoom() * 100);
        }


        function fit() {
            if (cy.nodes().empty()) {
                cy.reset();
                return;
            }

            cy.fit(cy.elements(), FIT_PADDING);

            if (cy.zoom() > MAX_FIT_ZOOM) {
                cy.zoom(MAX_FIT_ZOOM);
                cy.center();
            }
        }


        // Call after the canvas container changes size or becomes visible.
        function resize() {
            cy.resize();
        }


        // Cytoscape only wheel-zooms while drag-panning is on (Pan tool), so wheel zoom is handled
        // here for every tool, at one consistent speed. Touch pinch-zoom is still Cytoscape's.
        function onWheel(event) {
            event.preventDefault();
            event.stopPropagation();

            const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * LINE_HEIGHT : event.deltaY;
            const bounds = container.getBoundingClientRect();

            cy.zoom({
                level: cy.zoom() * Math.exp(-pixels * WHEEL_ZOOM_SPEED),
                renderedPosition: { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
            });
        }


        cy.on("viewport", syncGrid);
        syncGrid();

        // Listening on the parent in the capture phase runs before Cytoscape's own wheel handler.
        container.parentElement.addEventListener("wheel", onWheel, { capture: true, passive: false });

        return {
            cy,
            refreshStyle,
            setLabelsVisible,
            setTwoWayArrows,
            setNodeColors,
            setGridVisible,
            setSnapToGrid,
            snapPosition,
            zoomIn,
            zoomOut,
            zoomPercent,
            fit,
            resize,
        };
    }


    return { create };

})();
