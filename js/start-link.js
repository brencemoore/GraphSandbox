// Start Link
// Links into the app can say what to show first, so the feature pages (see scripts/pages.js) open
// straight onto their tool:
//   ?example=flow       loads an example graph (js/examples.js); two-graph examples use both workspaces
//   ?tab=flow           opens the analysis panel on a tab: metrics, routes, centrality, matrices, spectral or flow
//   ?compare            shows two workspaces side by side and checks them for isomorphism
// The canvas starts empty, so an example never replaces someone's work.

const StartLink = (() => {

    const TAB_PANES = {
        metrics: "metricsTab",
        routes: "routesTab",
        centrality: "centralityTab",
        matrices: "matricesTab",
        spectral: "spectralTab",
        flow: "flowTab",
    };

    const TAB_NAMES = {
        metricsTab: "Metrics",
        routesTab: "Routes",
        centralityTab: "Centrality",
        matricesTab: "Matrices",
        spectralTab: "Spectral",
        flowTab: "Flow",
    };


    function loadExample(name) {
        const graphs = ExampleGraphs.elementsFor(name);

        if (!graphs) {
            return;
        }

        if (graphs.length > 1) {
            Workspaces.addSecond();
        }

        graphs.forEach((elements, index) => {
            const workspace = Workspaces.all()[index];
            workspace.tools.replaceGraph(elements);
            workspace.history.clear();
        });

        Workspaces.setActive(Workspaces.all()[0]);
    }


    function openTab(name) {
        const paneId = TAB_PANES[name];

        if (paneId && !AnalysisPanel.openTab(paneId)) {
            Notify.show(`The ${TAB_NAMES[paneId]} tab is hidden. Turn it back on in Settings to use it.`, "secondary");
        }
    }


    function compare(checkIsomorphism) {
        if (!Workspaces.isSplit()) {
            Workspaces.addSecond();
        }

        checkIsomorphism();
    }


    // startPython loads Python early, since every one of these needs it; checkIsomorphism runs the check.
    function apply({ startPython, checkIsomorphism }) {
        const options = new URLSearchParams(location.search);

        if (![...options.keys()].some(key => ["example", "tab", "compare"].includes(key))) {
            return;
        }

        startPython();

        if (options.has("example")) {
            loadExample(options.get("example"));
        }

        if (options.has("tab")) {
            openTab(options.get("tab"));
        }

        if (options.has("compare")) {
            compare(checkIsomorphism);
        }

        // Fits once the panel and workspaces have their final size, so the whole example is in view.
        requestAnimationFrame(() => Workspaces.visible().forEach(workspace => workspace.canvas.fit()));
    }


    return { apply };

})();
