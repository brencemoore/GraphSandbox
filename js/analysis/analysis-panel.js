// Analysis Panel
// Runs the active tab's analysis in Python and keeps it current as the graph changes.
// Each tab updates automatically only when its setting is on (data-auto-update names it);
// otherwise it updates when opened or with Refresh. It follows one workspace's graph at a time (see setGraph).
// Tabs with their own controls (Flow) register a handler instead of an analysis (see setPaneHandler).

const AnalysisPanel = (() => {

    const AUTO_UPDATE_DELAY = 250;

    let cy = null;
    let panel = null;
    let refreshButton = null;
    let onLayoutChange = () => {};
    let updateTimer = null;
    let latestRun = 0;

    const autoUpdates = new Set();
    const paneHandlers = new Map();


    // Tabs either pick their analysis with a select or name it in data-analysis.
    function analysisName(pane) {
        const select = pane.querySelector("select[data-analysis-select]");
        return select ? select.value : pane.dataset.analysis;
    }


    function activePane() {
        return panel.querySelector(".tab-pane.active");
    }


    function isOpen() {
        return !panel.classList.contains("d-none");
    }


    function updatesAutomatically(pane) {
        return autoUpdates.has(pane.dataset.autoUpdate);
    }


    // Refresh is for tabs that run an analysis but do not update by themselves.
    function updateRefreshButton() {
        const pane = activePane();
        const hidden = paneHandlers.has(pane.id) || updatesAutomatically(pane);
        refreshButton.classList.toggle("d-none", hidden);
    }


    // Running

    async function runActiveTab() {
        const pane = activePane();
        updateRefreshButton();

        if (paneHandlers.has(pane.id)) {
            paneHandlers.get(pane.id)();
            return;
        }

        const container = pane.querySelector("[data-result]");
        const run = ++latestRun;

        if (!PythonEngine.isReady()) {
            container.replaceChildren(ResultViews.loading("Loading Python…"));
        }

        try {
            const result = await PythonEngine.run(analysisName(pane), GraphData.serialize(cy));

            if (run === latestRun) {
                container.replaceChildren(...ResultViews.render(result));
            }
        } catch (error) {
            container.replaceChildren(ResultViews.message(`Python is unavailable: ${error.message}`, "danger"));
        }
    }


    // Waits briefly so a burst of edits (or typing a name) runs once.
    function scheduleUpdate() {
        if (!isOpen() || !updatesAutomatically(activePane())) {
            return;
        }

        clearTimeout(updateTimer);
        updateTimer = setTimeout(runActiveTab, AUTO_UPDATE_DELAY);
    }


    // key is a tab's data-auto-update setting name, e.g. "autoUpdateMetrics".
    function setAutoUpdate(key, enabled) {
        enabled ? autoUpdates.add(key) : autoUpdates.delete(key);
        updateRefreshButton();
        scheduleUpdate();
    }


    // handler runs whenever the tab with this id is shown, instead of an analysis.
    function setPaneHandler(paneId, handler) {
        paneHandlers.set(paneId, handler);
    }


    // Analyzes another graph from now on, e.g. when the remaining workspace changes.
    function setGraph(graph) {
        if (graph === cy) {
            return;
        }

        cy?.off("add remove data", scheduleUpdate);
        cy = graph;
        cy.on("add remove data", scheduleUpdate);

        if (isOpen()) {
            runActiveTab();
        }
    }


    // Opening and Closing

    function open() {
        panel.classList.remove("d-none");
        onLayoutChange();
        runActiveTab();
    }


    function close() {
        if (!isOpen()) {
            return;
        }

        panel.classList.add("d-none");
        onLayoutChange();
    }


    function toggle() {
        isOpen() ? close() : open();
    }


    // Setup

    // layoutChangeListener is called when the panel opens or closes, so canvases can resize.
    function init(graph, layoutChangeListener) {
        panel = document.getElementById("analysisPanel");
        refreshButton = document.getElementById("refreshAnalysis");
        onLayoutChange = layoutChangeListener;

        panel.querySelectorAll("select[data-analysis-select]").forEach(select => select.addEventListener("change", runActiveTab));
        panel.querySelectorAll("[data-bs-toggle='tab']").forEach(tab => tab.addEventListener("shown.bs.tab", runActiveTab));

        refreshButton.addEventListener("click", runActiveTab);
        document.getElementById("closeAnalysis").addEventListener("click", close);

        setGraph(graph);
    }


    return { init, open, toggle, close, isOpen, setGraph, setAutoUpdate, setPaneHandler };

})();
