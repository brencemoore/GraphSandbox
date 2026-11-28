// Analysis Panel
// Runs the active tab's analysis in Python and, with automatic updates on, keeps it current as the graph
// changes; otherwise it updates when opened or with Refresh. It follows one workspace's graph at a time
// (see setGraph). Tabs can be hidden in Settings, and hidden tabs never run.
// Tabs with their own controls (Flow) register a handler instead of an analysis (see setPaneHandler).

const AnalysisPanel = (() => {

    const AUTO_UPDATE_DELAY = 250;

    let cy = null;
    let panel = null;
    let refreshButton = null;
    let emptyMessage = null;
    let onLayoutChange = () => {};
    let autoUpdate = false;
    let updateTimer = null;
    let latestRun = 0;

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


    // Refresh is for tabs that run an analysis but do not update by themselves.
    function updateRefreshButton() {
        const hidden = !hasVisibleTabs() || paneHandlers.has(activePane().id) || autoUpdate;
        refreshButton.classList.toggle("d-none", hidden);
    }


    // Tabs

    function tabButtons() {
        return Array.from(panel.querySelectorAll("[data-bs-toggle='tab']"));
    }


    function isTabVisible(button) {
        return !button.parentElement.classList.contains("d-none");
    }


    function hasVisibleTabs() {
        return tabButtons().some(isTabVisible);
    }


    // Moves off a hidden tab to the first visible one; with every tab hidden, a message says so instead.
    function showVisibleTab() {
        const visible = tabButtons().filter(isTabVisible);
        const active = tabButtons().find(button => button.classList.contains("active"));

        emptyMessage.classList.toggle("d-none", visible.length > 0);
        panel.querySelectorAll(".tab-pane").forEach(pane => pane.classList.toggle("d-none", visible.length === 0));
        updateRefreshButton();

        if (visible.length > 0 && !isTabVisible(active)) {
            bootstrap.Tab.getOrCreateInstance(visible[0]).show();
        }
    }


    // paneId is a tab pane's id, e.g. "flowTab".
    function setTabVisible(paneId, visible) {
        panel.querySelector(`[data-bs-target="#${paneId}"]`).parentElement.classList.toggle("d-none", !visible);
        showVisibleTab();
    }


    // Running

    async function runActiveTab() {
        const pane = activePane();
        updateRefreshButton();

        if (!isOpen() || !hasVisibleTabs()) {
            return;
        }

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
            const name = analysisName(pane);
            const result = await PythonEngine.run(name, GraphData.serialize(cy), MetricsSettings.analysisOptions(name));

            if (run === latestRun) {
                container.replaceChildren(...ResultViews.render(result));
            }
        } catch (error) {
            container.replaceChildren(ResultViews.message(`Python is unavailable: ${error.message}`, "danger"));
        }
    }


    // Waits briefly so a burst of edits (or typing a name) runs once.
    function scheduleUpdate() {
        if (!autoUpdate || !isOpen() || LabelDrag.isLabelMove(cy)) {
            return;
        }

        clearTimeout(updateTimer);
        updateTimer = setTimeout(runActiveTab, AUTO_UPDATE_DELAY);
    }


    function setAutoUpdate(enabled) {
        autoUpdate = enabled;
        updateRefreshButton();
        scheduleUpdate();
    }


    // Opens the panel on the tab with this pane id (e.g. "flowTab"), for links such as ?tab=flow.
    // Returns false, without opening, when that tab is hidden in Settings.
    function openTab(paneId) {
        const button = panel.querySelector(`[data-bs-target="#${paneId}"]`);

        if (!isTabVisible(button)) {
            return false;
        }

        bootstrap.Tab.getOrCreateInstance(button).show();
        open();
        return true;
    }


    // Runs the tab again if it is the one showing, e.g. after its settings change.
    function refreshTab(paneId) {
        if (isOpen() && activePane()?.id === paneId) {
            runActiveTab();
        }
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
        emptyMessage = document.getElementById("noAnalysisTabs");
        onLayoutChange = layoutChangeListener;

        panel.querySelectorAll("select[data-analysis-select]").forEach(select => select.addEventListener("change", runActiveTab));
        tabButtons().forEach(tab => tab.addEventListener("shown.bs.tab", runActiveTab));

        refreshButton.addEventListener("click", runActiveTab);
        document.getElementById("closeAnalysis").addEventListener("click", close);

        setGraph(graph);
    }


    return { init, isOpen, open, toggle, close, setGraph, setAutoUpdate, setTabVisible, setPaneHandler, refreshTab, openTab };

})();
