// Inspector
// Renames a workspace's selected node or edge, and sets an edge's value, direction, flow and capacity.

const Inspector = (() => {

    function describe(target) {
        if (target.isNode()) {
            return "Node";
        }

        const arrow = target.data("directed") ? "→" : "–";
        return `Edge ${target.source().data("label")} ${arrow} ${target.target().data("label")}`;
    }


    function blurOnEnter(event) {
        if (event.key === "Enter") {
            event.target.blur();
        }
    }


    // The direction buttons always list the edge's ends in node order, so they stay put when the edge is reversed.
    function endsInOrder(edge) {
        return [edge.source(), edge.target()].sort((a, b) => Number(a.id()) - Number(b.id()));
    }


    // "both", "first" (pointing from the first end to the second) or "second".
    function directionOf(edge) {
        if (!edge.data("directed")) {
            return "both";
        }

        return edge.source().same(endsInOrder(edge)[0]) ? "first" : "second";
    }


    // card is the workspace's inspector element; its parts are found by data-role.
    function create(cy, history, card) {
        const title = card.querySelector("[data-role='inspector-title']");
        const nameInput = card.querySelector("[data-role='element-name']");
        const edgeFields = card.querySelector("[data-role='edge-value-field']");
        const valueInput = card.querySelector("[data-role='edge-value']");
        const flowInput = card.querySelector("[data-role='edge-flow']");
        const capacityInput = card.querySelector("[data-role='edge-capacity']");
        const directionButtons = card.querySelectorAll("[data-direction]");

        let element = null;
        let editStartState = null;
        let refreshScheduled = false;


        function selectedElement() {
            const selected = cy.elements(":selected");
            return selected.length === 1 ? selected[0] : null;
        }


        // Display

        function showDirection(edge) {
            const [first, second] = endsInOrder(edge).map(node => node.data("label"));
            const labels = { both: "Both ways", first: `${first} → ${second}`, second: `${second} → ${first}` };
            const direction = directionOf(edge);

            directionButtons.forEach(button => {
                button.textContent = labels[button.dataset.direction];
                button.classList.toggle("active", button.dataset.direction === direction);
            });
        }


        function showEdge(edge) {
            valueInput.value = edge.data("value");
            flowInput.value = edge.data("flow") ?? "";
            capacityInput.value = edge.data("capacity") ?? "";
            showDirection(edge);
        }


        function show(target) {
            element = target;

            title.textContent = describe(target);
            nameInput.value = target.isNode() ? target.data("label") : target.data("name");

            if (target.isEdge()) {
                showEdge(target);
            }

            edgeFields.classList.toggle("d-none", target.isNode());
            card.classList.remove("d-none");
        }


        function hide() {
            element = null;
            card.classList.add("d-none");
        }


        function refresh() {
            refreshScheduled = false;

            // Leave the fields alone while the user is typing in them.
            if (card.contains(document.activeElement) && document.activeElement.matches("input")) {
                return;
            }

            const target = selectedElement();
            target ? show(target) : hide();
        }


        // Selection events fire once per element, so refresh once per frame.
        function scheduleRefresh() {
            if (!refreshScheduled) {
                refreshScheduled = true;
                requestAnimationFrame(refresh);
            }
        }


        // Editing
        // Typing updates the graph live; each committed change is one undo step.

        function startEdit() {
            editStartState = history.snapshot();
        }


        function commitEdit() {
            history.record(editStartState);
            startEdit();
        }


        // An empty node name falls back to the node's id.
        function onNameInput() {
            const name = nameInput.value.trim();

            if (element.isNode()) {
                element.data("label", name || element.id());
            } else {
                element.data("name", name);
            }
        }


        function bindInput(input, onInput) {
            input.addEventListener("focus", startEdit);
            input.addEventListener("input", onInput);
            input.addEventListener("change", commitEdit);
            input.addEventListener("keydown", blurOnEnter);
        }


        // Direction
        // Cytoscape cannot swap an edge's ends, so pointing it the other way replaces it with a reversed copy (same id and data).

        function reverse(edge) {
            const data = { ...edge.data(), source: edge.data("target"), target: edge.data("source") };

            edge.remove();
            return cy.add({ group: "edges", data, selected: true });
        }


        function setDirection(direction) {
            const current = directionOf(element);

            if (direction === current) {
                return;
            }

            history.record();

            if (direction === "both") {
                element.data("directed", false);
                return;
            }

            const pointsFromFirst = element.source().same(endsInOrder(element)[0]);

            if (pointsFromFirst !== (direction === "first")) {
                element = reverse(element);
            }

            element.data("directed", true);
        }


        bindInput(nameInput, onNameInput);
        bindInput(valueInput, () => element.data("value", valueInput.value));
        bindInput(flowInput, () => element.data("flow", flowInput.value));
        bindInput(capacityInput, () => element.data("capacity", capacityInput.value));

        directionButtons.forEach(button => {
            button.addEventListener("click", () => setDirection(button.dataset.direction));
        });

        cy.on("select unselect add remove data", scheduleRefresh);
    }


    return { create };

})();
