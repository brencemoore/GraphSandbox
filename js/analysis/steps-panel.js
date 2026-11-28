// Steps Panel
// Starts step-by-step walkthroughs on the canvas (js/graph/step-view.js) from the analysis panel: any
// button with data-steps="<walkthrough>" runs it in Python (py/graph_steps.py). data-steps-start names
// a select holding the start node. It follows the active workspace, like the rest of the analysis panel.

const StepsPanel = (() => {

    const FULL_SCREEN_PANEL = "(max-width: 767.98px)";

    let workspace = null;
    let startSelect = null;
    let latestRun = 0;


    // Showing

    // tab is the id of the analysis tab the walkthrough came from.
    function show(walkthrough, tab) {
        workspace.steps.show({ ...walkthrough, tab });

        // On phones the panel covers the canvas, so it makes way for the steps.
        if (window.matchMedia(FULL_SCREEN_PANEL).matches) {
            AnalysisPanel.close();
        }
    }


    // Running

    function startNode(button) {
        const select = button.dataset.stepsStart && document.getElementById(button.dataset.stepsStart);
        return select ? select.value : "";
    }


    async function run(button) {
        const thisRun = ++latestRun;
        const tab = button.closest(".tab-pane").id;

        button.disabled = true;

        try {
            const result = await PythonEngine.steps(button.dataset.steps, GraphData.serialize(workspace.cy), startNode(button));

            if (thisRun !== latestRun) {
                return;
            }

            if (result.error) {
                Notify.show(result.error, "warning");
                return;
            }

            show(result, tab);
        } catch (error) {
            Notify.show(`Python is unavailable: ${error.message}`, "danger");
        } finally {
            button.disabled = false;
        }
    }


    function onClick(event) {
        const button = event.target.closest("[data-steps]");

        if (button) {
            run(button);
        }
    }


    // Start Node

    function updateStartSelect() {
        const nodes = workspace.cy.nodes().sort((a, b) => Number(a.id()) - Number(b.id()));
        const chosen = startSelect.value;

        startSelect.replaceChildren(...nodes.map(node => new Option(node.data("label"), node.id())));

        if (nodes.some(node => node.id() === chosen)) {
            startSelect.value = chosen;
        }
    }


    // An edit makes a walkthrough that is still being worked out out of date (one on the canvas ends by itself).
    function onGraphChange() {
        if (LabelDrag.isLabelMove(workspace.cy)) {
            return;
        }

        latestRun++;
        updateStartSelect();
    }


    // Following a Workspace

    function setWorkspace(newWorkspace) {
        if (newWorkspace === workspace) {
            return;
        }

        if (workspace) {
            workspace.cy.off("add remove data", onGraphChange);
            workspace.steps.hide();
        }

        latestRun++;
        workspace = newWorkspace;
        workspace.cy.on("add remove data", onGraphChange);
        updateStartSelect();
    }


    function init(firstWorkspace) {
        startSelect = document.getElementById("stepsStart");
        document.getElementById("analysisPanel").addEventListener("click", onClick);
        setWorkspace(firstWorkspace);
    }


    return { init, setWorkspace, show };

})();
