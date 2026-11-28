// Graph Tools
// Mouse editing of one workspace's graph: select, add node, connect nodes, pan.
// Keyboard shortcuts are routed to the active workspace by main.js.

const GraphTools = (() => {

    const MODES = {
        select: {
            hint: "Click, or drag to highlight an area · Shift adds",
            cursor: "default",
        },
        node: {
            hint: "Click the canvas to add a node · drag to pan",
            cursor: "crosshair",
        },
        edge: {
            hint: "Click or drag from one node to another to connect them",
            cursor: "pointer",
        },
        pan: {
            hint: "Drag to move the canvas",
            cursor: "grab",
        },
    };


    function hint(tool) {
        return MODES[tool].hint;
    }


    // snapPosition moves a position onto the grid while grid snapping is on (GraphCanvas).
    function create(cy, history, preview, snapPosition) {
        let activeTool = "select";
        let edgeSource = null;
        let dragStartState = null;
        let nodeDrag = null;
        let edgeDrag = null;
        let connectPress = null;


        // Editing

        function addNode(position) {
            const id = GraphNaming.nextNodeId(cy);
            const label = GraphNaming.nextNodeName(cy, AppSettings.get("nodeNames"), AppSettings.get("nodePrefix")) || id;

            history.record();
            cy.add({ group: "nodes", data: { id, label }, position: snapPosition(position) });
        }


        function snapNodes(nodes) {
            nodes.forEach(node => node.position(snapPosition(node.position())));
        }


        // Called when grid snapping is turned on; undo puts the nodes back.
        function snapAllToGrid() {
            const before = history.snapshot();
            const moved = cy.nodes().filter(node => {
                const { x, y } = node.position();
                const snapped = snapPosition({ x, y });
                return snapped.x !== x || snapped.y !== y;
            });

            if (moved.nonempty()) {
                snapNodes(moved);
                history.record(before);
            }
        }


        // With the directed setting on, connecting two nodes that already share an edge redirects it:
        // against a one-way edge (b to a along a → b) it goes both ways; along a two-way edge it points the new way.
        function redirectEdge(edge, source) {
            if (!AppSettings.get("directedEdges")) {
                return;
            }

            if (edge.data("directed") && edge.target().same(source)) {
                history.record();
                EdgeDirection.makeTwoWay(edge);
            } else if (!edge.data("directed")) {
                history.record();
                EdgeDirection.pointFrom(cy, edge, source);
            }
        }


        // Simple graph: no loops and no parallel edges. With the directed setting on, the edge points from source to target.
        function addEdge(source, target) {
            const existing = source.edgesWith(target);

            if (existing.nonempty()) {
                redirectEdge(existing, source);
                return;
            }

            if (source.same(target)) {
                return;
            }

            const name = GraphNaming.nextEdgeName(cy, AppSettings.get("edgeNames"), AppSettings.get("edgePrefix"));

            history.record();
            cy.add({
                group: "edges",
                data: {
                    source: source.id(),
                    target: target.id(),
                    name,
                    value: "",
                    directed: AppSettings.get("directedEdges"),
                    flow: "",
                    capacity: "",
                },
            });
        }


        function removeElements(elements) {
            if (elements.empty()) {
                return;
            }

            cancelEdge();
            history.record();
            elements.remove();
        }


        function deleteSelected() {
            removeElements(cy.elements(":selected"));
        }


        function clearGraph() {
            removeElements(cy.elements());
        }


        // Swaps in a whole new graph (e.g. from a file) as one undo step.
        function replaceGraph(elements) {
            cancelEdge();
            history.record();

            cy.batch(() => {
                cy.elements().remove();
                cy.add(elements);
            });
        }


        // Renames every node (in id order) or edge (in creation order) with the current default pattern, as one undo step.
        // Returns how many were renamed.
        function renameAll(elements, dataKey, style, prefix, fallback) {
            if (elements.empty()) {
                return 0;
            }

            history.record();
            cy.batch(() => {
                elements.forEach((element, index) => {
                    element.data(dataKey, GraphNaming.nameAt(style, prefix, index + 1) || fallback(element));
                });
            });

            return elements.length;
        }


        function renameNodes() {
            const nodes = cy.nodes().sort((a, b) => Number(a.id()) - Number(b.id()));
            return renameAll(nodes, "label", AppSettings.get("nodeNames"), AppSettings.get("nodePrefix"), node => node.id());
        }


        function renameEdges() {
            return renameAll(cy.edges(), "name", AppSettings.get("edgeNames"), AppSettings.get("edgePrefix"), () => "");
        }


        // Called when the directed setting is turned off; undo brings the directions back.
        function makeAllUndirected() {
            const directed = cy.edges("[?directed]");

            if (directed.nonempty()) {
                history.record();
                directed.forEach(EdgeDirection.makeTwoWay);
            }
        }


        function undo() {
            cancelEdge();
            history.undo();
        }


        function redo() {
            cancelEdge();
            history.redo();
        }


        function clearSelection() {
            cancelEdge();
            cy.elements().unselect();
        }


        // Connect Tool

        function startEdge(node) {
            edgeSource = node;
            node.removeClass("hovered").addClass("edge-source");
        }


        function cancelEdge() {
            if (edgeSource) {
                edgeSource.removeClass("edge-source");
                edgeSource = null;
            }

            cy.nodes(".edge-target").removeClass("edge-target");
            preview.hide();
        }


        function connectTo(node) {
            if (!edgeSource) {
                startEdge(node);
                return;
            }

            addEdge(edgeSource, node);
            cancelEdge();
            node.addClass("hovered");
        }


        // Modes

        function setCursor(cursor) {
            cy.container().style.cursor = cursor;
        }


        // Only select mode selects, and dragging empty canvas there highlights an area.
        // Every other tool pans when dragging empty canvas (they only act on clicks).
        // Select never pans; mouse-wheel zoom works in every tool (canvas.js).
        // Leaving select clears the selection; nodes cannot be moved with the pan or connect tools.
        function setTool(tool) {
            cancelEdge();
            activeTool = tool;

            if (tool !== "select") {
                cy.elements().unselect();
            }

            cy.autounselectify(tool !== "select");
            cy.boxSelectionEnabled(tool === "select");
            cy.userPanningEnabled(tool !== "select");
            cy.autoungrabify(tool === "pan" || tool === "edge");

            setCursor(MODES[tool].cursor);
        }


        // Event Handlers

        function onTapBackground(event) {
            if (event.target !== cy) {
                return;
            }

            cancelEdge();

            if (activeTool === "node") {
                addNode(event.position);
            }
        }


        function onTapNode(event) {
            if (activeTool === "edge") {
                connectTo(event.target);
            }
        }


        function onDoubleTap(event) {
            if (event.target === cy && activeTool !== "node" && activeTool !== "pan") {
                addNode(event.position);
            }
        }


        function onHoverElement(event) {
            if (activeTool === "select") {
                setCursor(event.target.selected() ? "move" : "pointer");
            }
        }


        function onLeaveElement() {
            setCursor(MODES[activeTool].cursor);
        }


        // While connecting, a hovered node is shown as the edge's target; otherwise it gets the hover halo.
        function onHoverNode(event) {
            const node = event.target;

            if (activeTool === "pan" || (edgeSource && node.same(edgeSource))) {
                return;
            }

            node.addClass(edgeSource ? "edge-target" : "hovered");
        }


        function onLeaveNode(event) {
            event.target.removeClass("hovered edge-target");
        }


        // Cytoscape sends no mouseout when the pointer leaves the canvas, so clear hover looks here.
        function onLeaveCanvas() {
            cy.nodes(".hovered, .edge-target").removeClass("hovered edge-target");
        }


        function drawEdgePreview(renderedPosition) {
            const target = cy.nodes(".edge-target");
            preview.draw(edgeSource, renderedPosition, target.nonempty() ? target[0] : null);
        }


        function onPointerMove(event) {
            if (edgeSource) {
                drawEdgePreview(event.renderedPosition);
            }
        }


        // Connect Tool Dragging
        // Pressing a node and dragging to another node connects them; releasing anywhere else cancels.
        // A plain click is still handled by onTapNode (click one node, then the other).
        // Touch events report the node a drag started on and send no hover events, so the node
        // under the pointer is looked up here instead; that works the same for mouse and touch.

        function nodeAt(position) {
            return cy.nodes().filter(node => {
                const center = node.position();
                return Math.hypot(position.x - center.x, position.y - center.y) <= node.outerWidth() / 2;
            });
        }


        function highlightTarget(target) {
            cy.nodes(".edge-target").difference(target).removeClass("edge-target");

            if (target.nonempty() && !target.same(edgeSource)) {
                target.addClass("edge-target");
            }
        }

        function onNodePress(event) {
            if (activeTool !== "edge") {
                return;
            }

            // A drag that starts on a node draws an edge, so it must not pan the canvas.
            connectPress = { node: event.target, panning: cy.userPanningEnabled(), dragging: false };
            cy.userPanningEnabled(false);
        }


        function onConnectDrag(event) {
            if (!connectPress) {
                return;
            }

            if (!connectPress.dragging) {
                connectPress.dragging = true;

                if (!edgeSource) {
                    startEdge(connectPress.node);
                }
            }

            highlightTarget(nodeAt(event.position).last());
            drawEdgePreview(event.renderedPosition);
        }


        function onConnectRelease(event) {
            if (!connectPress) {
                return;
            }

            const { dragging, panning } = connectPress;
            connectPress = null;
            cy.userPanningEnabled(panning);

            if (!dragging) {
                return;
            }

            const target = nodeAt(event.position).last();

            if (target.nonempty()) {
                addEdge(edgeSource, target);
            }

            cancelEdge();
        }


        // Dragging a selected node moves every selected node (Cytoscape does that) and the ends of every
        // selected edge, so everything selected moves together; one snapshot covers the whole move.
        function onGrabNode(event) {
            const node = event.target;
            dragStartState = history.snapshot();

            nodeDrag = node.selected()
                ? { node, lastPosition: { ...node.position() }, followers: cy.edges(":selected").connectedNodes().not(":selected") }
                : null;
        }


        function onDragNode(event) {
            if (!nodeDrag || !event.target.same(nodeDrag.node)) {
                return;
            }

            const position = nodeDrag.node.position();
            nodeDrag.followers.shift({ x: position.x - nodeDrag.lastPosition.x, y: position.y - nodeDrag.lastPosition.y });
            nodeDrag.lastPosition = { ...position };
        }


        function onDropNode(event) {
            snapNodes(event.target);

            if (nodeDrag) {
                snapNodes(nodeDrag.followers);
                nodeDrag = null;
            }

            history.record(dragStartState);
        }


        // Cytoscape cannot drag edges, so dragging a selected edge moves
        // the selected nodes and the endpoints of the selected edges.
        // Cytoscape treats a drag from an edge like the background, so highlighting and panning are paused meanwhile.
        function onEdgePress(event) {
            if (activeTool !== "select" || !event.target.selected()) {
                return;
            }

            const selected = cy.elements(":selected");

            edgeDrag = {
                panning: cy.userPanningEnabled(),
                edge: event.target,
                nodes: selected.nodes().union(selected.edges().connectedNodes()),
                lastPosition: { ...event.position },
                startState: history.snapshot(),
                moved: false,
            };

            cy.boxSelectionEnabled(false);
            cy.userPanningEnabled(false);
        }


        function onPointerDrag(event) {
            if (!edgeDrag) {
                return;
            }

            edgeDrag.nodes.shift({
                x: event.position.x - edgeDrag.lastPosition.x,
                y: event.position.y - edgeDrag.lastPosition.y,
            });

            edgeDrag.lastPosition = { ...event.position };
            edgeDrag.moved = true;

            // Releasing over the edge would otherwise count as a click that selects only it.
            edgeDrag.edge.unselectify();
        }


        function onPointerRelease() {
            if (!edgeDrag) {
                return;
            }

            if (edgeDrag.moved) {
                const edge = edgeDrag.edge;
                snapNodes(edgeDrag.nodes);
                history.record(edgeDrag.startState);
                setTimeout(() => edge.selectify());
            }

            cy.boxSelectionEnabled(activeTool === "select");
            cy.userPanningEnabled(edgeDrag.panning);
            edgeDrag = null;
        }


        // Setup

        cy.on("tap", onTapBackground);
        cy.on("tap", "node", onTapNode);
        cy.on("dbltap", onDoubleTap);
        cy.on("mouseover", "node, edge", onHoverElement);
        cy.on("mouseout", "node, edge", onLeaveElement);
        cy.on("mouseover", "node", onHoverNode);
        cy.on("mouseout", "node", onLeaveNode);
        cy.on("mousemove", onPointerMove);
        cy.on("grabon", "node", onGrabNode);
        cy.on("drag", "node", onDragNode);
        cy.on("dragfreeon", "node", onDropNode);
        cy.on("tapstart", "edge", onEdgePress);
        cy.on("tapdrag", onPointerDrag);
        cy.on("tapend", onPointerRelease);
        cy.on("tapstart", "node", onNodePress);
        cy.on("tapdrag", onConnectDrag);
        cy.on("tapend", onConnectRelease);

        cy.container().addEventListener("mouseleave", onLeaveCanvas);

        setTool(activeTool);

        return {
            setTool,
            currentTool: () => activeTool,
            deleteSelected,
            clearSelection,
            clearGraph,
            replaceGraph,
            renameNodes,
            renameEdges,
            snapAllToGrid,
            makeAllUndirected,
            undo,
            redo,
        };
    }


    return { create, hint };

})();
