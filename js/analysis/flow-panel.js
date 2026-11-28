// Flow Panel
// The analysis panel's Flow tab: picks the source and sink, finds the maximum flow in Python
// (py/graph_flow.py), lists the result and starts the step-by-step view on the canvas (js/graph/flow-view.js).
// It follows the active workspace, like the rest of the analysis panel.

const FlowPanel = (() => {

    const SOURCE_NAMES = ["s", "source"];
    const SINK_NAMES = ["t", "sink"];
    const FULL_SCREEN_PANEL = "(max-width: 767.98px)";

    let workspace = null;
    let sourceSelect = null;
    let sinkSelect = null;
    let resultArea = null;
    let latestRun = 0;


    function createElement(tag, className = "", text = "") {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    }


    // Source and Sink

    function nodesInOrder() {
        return workspace.cy.nodes().sort((a, b) => Number(a.id()) - Number(b.id()));
    }


    // Keeps the current choice; otherwise picks a node named s / t (or source / sink), else the first / last node.
    function chooseDefault(select, nodes, names, fallback) {
        const ids = nodes.map(node => node.id());

        if (ids.includes(select.dataset.chosen)) {
            return select.dataset.chosen;
        }

        const named = nodes.find(node => names.includes(String(node.data("label")).toLowerCase()));
        return named ? named.id() : fallback(ids);
    }


    function fillSelect(select, nodes, chosen) {
        select.replaceChildren(...nodes.map(node => new Option(node.data("label"), node.id())));
        select.value = chosen;
    }


    function updateSelects() {
        const nodes = nodesInOrder();

        fillSelect(sourceSelect, nodes, chooseDefault(sourceSelect, nodes, SOURCE_NAMES, ids => ids[0]));
        fillSelect(sinkSelect, nodes, chooseDefault(sinkSelect, nodes, SINK_NAMES, ids => ids[ids.length - 1]));
    }


    function remember(event) {
        event.target.dataset.chosen = event.target.value;
    }


    // Result

    function statRow(result) {
        const row = createElement("div", "row row-cols-3 g-0 border rounded-3 text-center mb-3");

        [["Maximum flow", result.max_flow], ["Started at", result.start], ["Steps", result.paths.length]].forEach(([name, value], at) => {
            const cell = createElement("div", at > 0 ? "col py-3 border-start" : "col py-3");
            cell.append(createElement("div", "small text-body-secondary", name), createElement("div", "fs-4 fw-semibold", String(value)));
            row.append(cell);
        });

        return row;
    }


    function pathList(paths) {
        const list = createElement("ol", "list-group list-group-numbered list-group-flush small mb-3");

        paths.forEach(({ path, amount }) => {
            const item = createElement("li", "list-group-item d-flex gap-2 px-0");
            item.append(createElement("span", "font-monospace me-auto text-break", path), createElement("span", "fw-semibold text-nowrap", `+${amount}`));
            list.append(item);
        });

        return list;
    }


    function section(title, ...content) {
        const wrapper = createElement("div", "mb-3");
        wrapper.append(createElement("div", "small fw-semibold text-body-secondary mb-1", title), ...content);
        return wrapper;
    }


    function showSteps(result) {
        workspace.flow.show(result);

        // On phones the panel covers the canvas, so it makes way for the steps.
        if (window.matchMedia(FULL_SCREEN_PANEL).matches) {
            AnalysisPanel.close();
        }
    }


    function stepsButton(result) {
        const button = createElement("button", "btn btn-outline-secondary w-100");
        button.type = "button";
        button.append(createElement("i", "bi bi-eye me-1"), "Show the steps on the canvas");
        button.addEventListener("click", () => showSteps(result));
        return button;
    }


    function renderResult(result) {
        const parts = [statRow(result)];

        if (result.paths.length > 0) {
            parts.push(section("Augmenting paths", pathList(result.paths)));
        }

        if (result.cut.length > 0) {
            parts.push(section("Minimum cut", createElement("div", "font-monospace small text-break", result.cut.join(", "))));
        }

        result.notes.forEach(note => parts.push(createElement("div", "small text-body-secondary mb-2", note)));
        parts.push(stepsButton(result));

        resultArea.replaceChildren(...parts);
    }


    function message(text, variant = "secondary") {
        resultArea.replaceChildren(ResultViews.message(text, variant));
    }


    // Running

    async function findMaxFlow() {
        if (workspace.cy.nodes().length < 2) {
            message("Add at least 2 nodes: a source and a sink.");
            return;
        }

        const run = ++latestRun;

        if (!PythonEngine.isReady()) {
            resultArea.replaceChildren(ResultViews.loading("Loading Python…"));
        }

        try {
            const result = await PythonEngine.maxFlow(GraphData.serialize(workspace.cy), sourceSelect.value, sinkSelect.value);

            if (run !== latestRun) {
                return;
            }

            if (result.error) {
                message(result.error, "warning");
                return;
            }

            renderResult(result);
            showSteps(result);
        } catch (error) {
            message(`Python is unavailable: ${error.message}`, "danger");
        }
    }


    // An edit makes the result out of date (the canvas steps end by themselves).
    function onGraphChange() {
        latestRun++;
        updateSelects();

        if (resultArea.childElementCount > 0) {
            message("The graph changed. Find the maximum flow again to see the new steps.");
        }
    }


    // Following a Workspace

    function setWorkspace(newWorkspace) {
        if (newWorkspace === workspace) {
            return;
        }

        if (workspace) {
            workspace.cy.off("add remove data", onGraphChange);
            workspace.flow.hide();
        }

        workspace = newWorkspace;
        workspace.cy.on("add remove data", onGraphChange);
        resultArea.replaceChildren();
        updateSelects();
    }


    function init(firstWorkspace) {
        sourceSelect = document.getElementById("flowSource");
        sinkSelect = document.getElementById("flowSink");
        resultArea = document.getElementById("flowResult");

        sourceSelect.addEventListener("change", remember);
        sinkSelect.addEventListener("change", remember);
        document.getElementById("findMaxFlow").addEventListener("click", findMaxFlow);

        AnalysisPanel.setPaneHandler("flowTab", updateSelects);
        setWorkspace(firstWorkspace);
    }


    return { init, setWorkspace };

})();
