// Edge Direction
// Pointing edges one way or both ways. Callers record the undo history first.

const EdgeDirection = (() => {

    // Cytoscape cannot swap an edge's ends, so this replaces the edge with a reversed copy (same id, data and selection).
    function reverse(cy, edge) {
        const data = { ...edge.data(), source: edge.data("target"), target: edge.data("source") };
        const selected = edge.selected();

        edge.remove();
        return cy.add({ group: "edges", data, selected });
    }


    // Returns the edge, which is a new copy when it had to be reversed.
    function pointFrom(cy, edge, node) {
        const pointed = edge.source().same(node) ? edge : reverse(cy, edge);
        pointed.data("directed", true);
        return pointed;
    }


    function makeTwoWay(edge) {
        edge.data("directed", false);
    }


    return { reverse, pointFrom, makeTwoWay };

})();
