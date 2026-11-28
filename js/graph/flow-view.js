// Flow View
// Shows one workspace's maximum flow steps (py/graph_flow.py) on its canvas: colors for the vertices
// and edges in use, each edge's current (flow, capacity), and each vertex's temporary label above it.
// Nothing is written to the graph itself, so names, labels and the undo history stay as they are.
// Editing the graph ends the walkthrough, since the steps no longer match it.

const FlowView = (() => {

    const ROLE_CLASSES = [
        "flow-labeled", "flow-scanning", "flow-path", "flow-source", "flow-sink",
        "flow-labeling", "flow-examining", "flow-skipped", "flow-cut", "flow-forward", "flow-backward",
    ].join(" ");

    const DECIMALS = 4;
    const ZERO = 1e-9;
    const LABEL_GAP = 14;


    function formatted(number) {
        return String(Number(number.toFixed(DECIMALS)));
    }


    function part(root, role) {
        return root.querySelector(`[data-role="${role}"]`);
    }


    // Vertex Labels

    function labelBadge(text) {
        const badge = document.createElement("span");
        badge.className = "badge text-bg-dark font-monospace position-absolute translate-middle";
        badge.textContent = text;
        return badge;
    }


    // labelLayer is the overlay the badges sit in; they follow their vertices as the canvas moves.
    function createLabels(cy, labelLayer) {
        const badges = new Map();
        let placeScheduled = false;


        function place() {
            placeScheduled = false;

            badges.forEach((badge, id) => {
                const node = cy.getElementById(id);
                const position = node.renderedPosition();

                badge.style.left = `${position.x}px`;
                badge.style.top = `${position.y - node.renderedOuterHeight() / 2 - LABEL_GAP}px`;
            });
        }


        function schedulePlace() {
            if (!placeScheduled && badges.size > 0) {
                placeScheduled = true;
                requestAnimationFrame(place);
            }
        }


        // values maps node ids to label text, e.g. "(a+, 3)".
        function show(values) {
            badges.clear();
            Object.entries(values).forEach(([id, text]) => badges.set(id, labelBadge(text)));
            labelLayer.replaceChildren(...badges.values());
            place();
        }


        cy.on("viewport position resize", schedulePlace);

        return { show, clear: () => show({}) };
    }


    // Instance

    // root is the workspace element holding the flow-steps card and the flow-labels overlay.
    function create(cy, root) {
        const card = part(root, "flow-steps");
        const title = part(root, "flow-step-title");
        const count = part(root, "flow-step-count");
        const text = part(root, "flow-step-text");
        const total = part(root, "flow-total");
        const scrubber = part(root, "flow-scrubber");
        const labels = createLabels(cy, part(root, "flow-labels"));

        let result = null;
        let index = 0;


        function isShowing() {
            return result !== null;
        }


        // Canvas

        // Edges show their flow at this substep; undirected edges get an arrow the way their flow goes.
        function showFlows(flows) {
            cy.edges().forEach(edge => {
                const flow = flows[edge.id()] ?? 0;
                edge.scratch("flowLabel", `(${formatted(Math.abs(flow))}, ${edge.data("capacity") || "_"})`);

                if (!edge.data("directed") && Math.abs(flow) > ZERO) {
                    edge.addClass(flow > 0 ? "flow-forward" : "flow-backward");
                }
            });
        }


        function addRoles(roles) {
            Object.entries(roles).forEach(([id, role]) => cy.getElementById(id).addClass(`flow-${role}`));
        }


        function paint(frame) {
            cy.batch(() => {
                cy.elements().removeClass(ROLE_CLASSES);
                cy.getElementById(result.source).addClass("flow-source");
                cy.getElementById(result.sink).addClass("flow-sink");
                addRoles(frame.nodes);
                addRoles(frame.edges);
                showFlows(frame.flows);
                cy.edges().updateStyle();
            });

            labels.show(frame.values);
        }


        function clearCanvas() {
            cy.batch(() => {
                cy.elements().removeClass(ROLE_CLASSES);
                cy.edges().removeScratch("flowLabel");
                cy.edges().updateStyle();
            });

            labels.clear();
        }


        // Steps Card

        function showFrame(newIndex) {
            const frames = result.frames;
            index = Math.max(0, Math.min(newIndex, frames.length - 1));

            const frame = frames[index];
            title.textContent = frame.step > 0 ? `Step ${frame.step}: ${frame.title}` : frame.title;
            count.textContent = `${index + 1} / ${frames.length}`;
            text.textContent = frame.text;
            total.textContent = frame.total;
            scrubber.value = index;

            paint(frame);
        }


        // First substep of the step before or after the current one (or the start of the current step when going back).
        function jumpStep(direction) {
            const frames = result.frames;
            const step = frames[index].step;

            if (direction > 0) {
                const next = frames.findIndex((frame, at) => at > index && frame.step > step);
                showFrame(next === -1 ? frames.length - 1 : next);
                return;
            }

            const startOfStep = frames.findIndex(frame => frame.step === step);
            const target = startOfStep < index ? step : step - 1;
            showFrame(Math.max(0, frames.findIndex(frame => frame.step === target)));
        }


        // Showing and Hiding

        function show(flowResult) {
            result = flowResult;
            scrubber.max = result.frames.length - 1;
            card.classList.remove("d-none");
            showFrame(0);
        }


        function hide() {
            if (!result) {
                return;
            }

            result = null;
            card.classList.add("d-none");
            clearCanvas();
        }


        part(root, "flow-close").addEventListener("click", hide);
        part(root, "flow-previous").addEventListener("click", () => showFrame(index - 1));
        part(root, "flow-next").addEventListener("click", () => showFrame(index + 1));
        part(root, "flow-previous-step").addEventListener("click", () => jumpStep(-1));
        part(root, "flow-next-step").addEventListener("click", () => jumpStep(1));
        scrubber.addEventListener("input", () => showFrame(Number(scrubber.value)));

        cy.on("add remove data", hide);

        return { show, hide, isShowing };
    }


    return { create };

})();
