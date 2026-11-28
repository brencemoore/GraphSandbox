// Metrics Settings
// The window opened from Settings for choosing which Metrics properties are calculated, and whether
// edge and node connectivity list a smallest cut or show just its size. It edits the Settings draft
// (hiddenMetrics, edgeCutDetail, nodeCutDetail), so its choices apply when Settings is saved.
// Properties that are off are never calculated (py/graph_properties.py uses the same ids).

const MetricsSettings = (() => {

    const ALL_GRAPHS = "";
    const UNDIRECTED_ONLY = "Graphs without directed edges";
    const DIRECTED_ONLY = "Graphs with directed edges";

    // cut names the setting that picks between the number only and the number with a cut.
    const PROPERTIES = [
        { id: "nodes", label: "Nodes", scope: ALL_GRAPHS },
        { id: "edges", label: "Edges", scope: ALL_GRAPHS },
        { id: "density", label: "Density", scope: ALL_GRAPHS },
        { id: "components", label: "Components", scope: ALL_GRAPHS },
        { id: "connected", label: "Connected (strongly and weakly with directions)", scope: ALL_GRAPHS },
        { id: "strong_components", label: "Strong components", scope: DIRECTED_ONLY },
        { id: "edge_directions", label: "One-way and two-way edges", scope: DIRECTED_ONLY },
        { id: "edge_connectivity", label: "Edge connectivity (cut edges)", scope: ALL_GRAPHS, cut: "edgeCutDetail" },
        { id: "node_connectivity", label: "Node connectivity (cut vertices)", scope: ALL_GRAPHS, cut: "nodeCutDetail" },
        { id: "degree_sequence", label: "Degree sequence (in and out with directions)", scope: ALL_GRAPHS },
        { id: "total_value", label: "Total edge value", scope: "Graphs with edge values" },
        { id: "diameter", label: "Diameter", scope: ALL_GRAPHS },
        { id: "radius", label: "Radius", scope: ALL_GRAPHS },
        { id: "girth", label: "Girth", scope: ALL_GRAPHS },
        { id: "tree", label: "Tree", scope: UNDIRECTED_ONLY },
        { id: "acyclic", label: "Acyclic (DAG)", scope: DIRECTED_ONLY },
        { id: "arborescence", label: "Rooted tree (arborescence)", scope: DIRECTED_ONLY },
        { id: "reciprocity", label: "Reciprocity", scope: DIRECTED_ONLY },
        { id: "bipartite", label: "Bipartite", scope: ALL_GRAPHS },
        { id: "planar", label: "Planar", scope: ALL_GRAPHS },
        { id: "faces", label: "Faces", scope: ALL_GRAPHS },
        { id: "average_clustering", label: "Average clustering", scope: ALL_GRAPHS },
        { id: "transitivity", label: "Transitivity", scope: ALL_GRAPHS },
        { id: "algebraic_connectivity", label: "Algebraic connectivity", scope: ALL_GRAPHS },
    ];

    const CUT_CHOICES = [
        { value: "count", label: "Number only" },
        { value: "list", label: "Number and the cut" },
    ];

    const DEFAULTS = { hiddenMetrics: "", edgeCutDetail: "list", nodeCutDetail: "list" };

    let modal = null;
    let list = null;
    let draft = null;


    // Hidden properties are saved as one comma-separated setting.

    function hiddenIds(settings) {
        return new Set(settings.hiddenMetrics.split(",").filter(Boolean));
    }


    function setHidden(id, hidden) {
        const ids = hiddenIds(draft);
        hidden ? ids.add(id) : ids.delete(id);
        draft.hiddenMetrics = PROPERTIES.map(property => property.id).filter(key => ids.has(key)).join(",");
    }


    // For PythonEngine.run: what Metrics should calculate, from the saved settings.
    function analysisOptions(analysisName) {
        if (analysisName !== "graph_properties") {
            return {};
        }

        const settings = AppSettings.all();
        return { hidden: [...hiddenIds(settings)], edgeCut: settings.edgeCutDetail, nodeCut: settings.nodeCutDetail };
    }


    // List

    function element(tag, className, text) {
        const node = document.createElement(tag);
        node.className = className;

        if (text) {
            node.textContent = text;
        }

        return node;
    }


    function propertySwitch(property, on) {
        const item = element("div", "form-check form-switch");
        const input = element("input", "form-check-input");
        const label = element("label", "form-check-label", property.label);

        input.type = "checkbox";
        input.id = `metric-${property.id}`;
        input.checked = on;
        input.dataset.metric = property.id;
        label.htmlFor = input.id;
        item.append(input, label);

        if (property.scope) {
            item.append(element("div", "form-text mt-0", property.scope));
        }

        return item;
    }


    function cutChoices(property, on) {
        const group = element("div", "d-flex flex-wrap gap-3 ms-4 mb-2");

        CUT_CHOICES.forEach(choice => {
            const item = element("div", "form-check");
            const input = element("input", "form-check-input");
            const label = element("label", "form-check-label small", choice.label);

            input.type = "radio";
            input.name = property.cut;
            input.id = `${property.cut}-${choice.value}`;
            input.value = choice.value;
            input.checked = draft[property.cut] === choice.value;
            input.disabled = !on;
            input.dataset.cut = property.cut;
            label.htmlFor = input.id;
            item.append(input, label);
            group.append(item);
        });

        return group;
    }


    function showDraft() {
        const hidden = hiddenIds(draft);

        list.replaceChildren(...PROPERTIES.flatMap(property => {
            const on = !hidden.has(property.id);
            return property.cut ? [propertySwitch(property, on), cutChoices(property, on)] : [propertySwitch(property, on)];
        }));
    }


    function onChange(event) {
        const input = event.target;

        if (input.dataset.metric) {
            setHidden(input.dataset.metric, !input.checked);
            showDraft();
        } else if (input.dataset.cut) {
            draft[input.dataset.cut] = input.value;
        }
    }


    function resetToDefaults() {
        Object.assign(draft, DEFAULTS);
        showDraft();
    }


    // Window

    // Edits settings (the Settings draft) in place; resolves once the window has closed.
    function edit(settings) {
        draft = settings;
        showDraft();

        return new Promise(resolve => {
            modal._element.addEventListener("hidden.bs.modal", resolve, { once: true });
            modal.show();
        });
    }


    function init() {
        const dialog = document.getElementById("metricsSettingsModal");
        modal = bootstrap.Modal.getOrCreateInstance(dialog);
        list = document.getElementById("metricsPropertyList");

        list.addEventListener("change", onChange);
        document.getElementById("resetMetricsSettings").addEventListener("click", resetToDefaults);
    }


    return { init, edit, analysisOptions };

})();
