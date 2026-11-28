// Step View
// Walks through one of the step-by-step walkthroughs (py/step_frames.py) on a workspace's canvas, one
// substep at a time: colors for the vertices and edges in use, badges above vertices (e.g. a flow
// label or a distance) and edge labels (e.g. (flow, capacity) or the order edges were used in).
// Nothing is written to the graph itself, so names, labels and the undo history stay as they are.
// Editing the graph ends the walkthrough, since the steps no longer match it.

const StepView = (() => {

    const ROLES = ["current", "visited", "path", "rejected", "skipped"];
    const ROLE_CLASSES = [...ROLES, "endpoint", "forward", "backward"].map(role => `step-${role}`).join(" ");
    const LEGEND_COLORS = {
        current: "bg-warning",
        visited: "bg-info",
        path: "bg-success",
        rejected: "bg-danger",
        skipped: "bg-secondary",
    };

    const LABEL_GAP = 14;


    function part(root, role) {
        return root.querySelector(`[data-role="${role}"]`);
    }


    function createElement(tag, className = "", text = "") {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    }


    // Vertex Badges

    function badge(text) {
        return createElement("span", "badge text-bg-dark font-monospace position-absolute translate-middle", text);
    }


    // layer is the overlay the badges sit in; they follow their vertices as the canvas moves.
    function createBadges(cy, layer) {
        const badges = new Map();
        let placeScheduled = false;


        function place() {
            placeScheduled = false;

            badges.forEach((element, id) => {
                const node = cy.getElementById(id);
                const position = node.renderedPosition();

                element.style.left = `${position.x}px`;
                element.style.top = `${position.y - node.renderedOuterHeight() / 2 - LABEL_GAP}px`;
            });
        }


        function schedulePlace() {
            if (!placeScheduled && badges.size > 0) {
                placeScheduled = true;
                requestAnimationFrame(place);
            }
        }


        // values maps node ids to badge text, e.g. "(a+, 3)".
        function show(values) {
            badges.clear();
            Object.entries(values).forEach(([id, text]) => badges.set(id, badge(text)));
            layer.replaceChildren(...badges.values());
            place();
        }


        cy.on("viewport position resize", schedulePlace);

        return { show, clear: () => show({}) };
    }


    // Legend: what each color means in this walkthrough.

    function legendItem([role, text]) {
        const item = createElement("span", "d-inline-flex align-items-center text-nowrap");
        item.append(createElement("span", `d-inline-block p-1 rounded-circle me-1 ${LEGEND_COLORS[role]}`), text);
        return item;
    }


    // Only the colors this walkthrough uses, e.g. no red when a route was found.
    function usedLegend(walkthrough) {
        const used = new Set(walkthrough.frames.flatMap(frame => [...Object.values(frame.nodes), ...Object.values(frame.edges)]));
        return walkthrough.legend.filter(([role]) => used.has(role));
    }


    // Instance

    // root is the workspace element holding the step card and the step-badges overlay.
    function create(cy, root) {
        const card = part(root, "steps");
        const name = part(root, "step-name");
        const title = part(root, "step-title");
        const count = part(root, "step-count");
        const text = part(root, "step-text");
        const status = part(root, "step-status");
        const legend = part(root, "step-legend");
        const scrubber = part(root, "step-scrubber");
        const badges = createBadges(cy, part(root, "step-badges"));

        let result = null;
        let index = 0;


        function isShowing() {
            return result !== null;
        }


        // Canvas

        function addRoles(roles) {
            Object.entries(roles).forEach(([id, role]) => cy.getElementById(id).addClass(`step-${role}`));
        }


        function paint(frame) {
            cy.batch(() => {
                cy.elements().removeClass(ROLE_CLASSES);
                cy.edges().removeScratch("stepLabel");

                result.endpoints.forEach(id => cy.getElementById(id).addClass("step-endpoint"));
                addRoles(frame.nodes);
                addRoles(frame.edges);
                addRoles(frame.arrows);
                Object.entries(frame.edge_labels).forEach(([id, label]) => cy.getElementById(id).scratch("stepLabel", label));

                cy.edges().updateStyle();
            });

            badges.show(frame.values);
        }


        function clearCanvas() {
            cy.batch(() => {
                cy.elements().removeClass(ROLE_CLASSES);
                cy.edges().removeScratch("stepLabel");
                cy.edges().updateStyle();
            });

            badges.clear();
        }


        // Step Card

        function showFrame(newIndex) {
            const frames = result.frames;
            index = Math.max(0, Math.min(newIndex, frames.length - 1));

            const frame = frames[index];
            title.textContent = frame.step > 0 ? `Step ${frame.step}: ${frame.title}` : frame.title;
            count.textContent = `${index + 1} / ${frames.length}`;
            text.textContent = frame.text;
            status.textContent = frame.status;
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

        // walkthrough.tab is the id of the analysis tab it came from, so hiding that tab can end it.
        function show(walkthrough) {
            result = walkthrough;
            name.textContent = result.title;
            legend.replaceChildren(...usedLegend(result).map(legendItem));
            scrubber.max = result.frames.length - 1;
            card.classList.remove("d-none");
            showFrame(0);
        }


        // With a tab id, only ends a walkthrough that came from that tab.
        function hide(tab) {
            if (!result || (tab && result.tab !== tab)) {
                return;
            }

            result = null;
            card.classList.add("d-none");
            clearCanvas();
        }


        part(root, "step-close").addEventListener("click", () => hide());
        part(root, "step-previous").addEventListener("click", () => showFrame(index - 1));
        part(root, "step-next").addEventListener("click", () => showFrame(index + 1));
        part(root, "step-previous-step").addEventListener("click", () => jumpStep(-1));
        part(root, "step-next-step").addEventListener("click", () => jumpStep(1));
        scrubber.addEventListener("input", () => showFrame(Number(scrubber.value)));

        cy.on("add remove data", () => {
            if (!LabelDrag.isLabelMove(cy)) {
                hide();
            }
        });

        return { show, hide, isShowing };
    }


    return { create };

})();
