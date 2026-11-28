"""The Metrics tab's properties of a graph.

Undirected graphs get one list of properties. A graph with directed edges gets the directed version:
connectivity follows the directions (strongly or weakly connected), degrees split into in and out,
and diameter and radius follow the directions. A two-way edge counts both ways. Properties that only
make sense without directions (bipartite, planar, girth, algebraic connectivity) say that they
ignore them.

Each property has an id (listed in js/metrics-settings.js) so Settings can turn it off; properties
that are off are never calculated. Edge and node connectivity can show just the number, or the
number with one smallest cut.
"""

from functools import cached_property
from itertools import combinations, islice

import networkx as nx
import numpy as np

from graph_model import WEIGHT, arcs, has_directed_edges, has_negative_weights, is_weighted, vertex_label, edge_label
from graph_results import INFINITY, format_value, with_note


MAX_CUT_LABELS = 6
MAX_CUT_TRIES = 20_000

HIGHLIGHTS = {"nodes", "edges", "density", "components"}
LIST_CUT = "list"

PROPERTIES_NOTE = "Diameter, radius and algebraic connectivity use edge values (blank = 1)."
DIRECTED_NOTE = "Connectivity, degrees, diameter and radius follow edge directions; two-way edges count both ways."
ALL_HIDDEN = "Every Metrics property is turned off. Turn some back on in Settings → Metrics properties."
IGNORING = " (ignoring directions)"


# Structure

def algebraic_connectivity(graph):
    if graph.number_of_nodes() < 2:
        return 0
    laplacian = nx.laplacian_matrix(graph, weight=WEIGHT).toarray()
    return np.sort(np.linalg.eigvalsh(laplacian))[1]


def degree_list(degrees):
    return ", ".join(str(degree) for degree in sorted((degree for _, degree in degrees), reverse=True))


def cut_text(size, labels):
    """'2 (cut a, b)', listing at most MAX_CUT_LABELS of the cut's members."""
    shown = sorted(labels)[:MAX_CUT_LABELS]
    more = ", …" if len(labels) > MAX_CUT_LABELS else ""
    return f"{size} (cut {', '.join(shown)}{more})"


def arc_label(digraph, arc):
    """An arc of arcs(graph) as 'a→b' (or its edge's name), since a two-way edge has an arc each way."""
    tail, head = arc
    return digraph.edges[arc]["name"] or f"{vertex_label(digraph, tail)}→{vertex_label(digraph, head)}"


def edge_cut_labels(graph):
    if graph.is_directed():
        return [arc_label(graph, arc) for arc in nx.minimum_edge_cut(graph)]

    order = {vertex: index for index, vertex in enumerate(graph.nodes)}
    cut = [tuple(sorted(edge, key=order.get)) for edge in nx.minimum_edge_cut(graph)]
    return [edge_label(graph, edge) for edge in cut]


def edge_connectivity(graph, connected, list_cut):
    """Fewest edges whose removal disconnects the graph (for a DiGraph, strongly), with one such set
    when list_cut is on."""
    if graph.number_of_nodes() < 2:
        return "— (one node)"

    if not connected:
        return "0 (already disconnected)"

    if not list_cut:
        return nx.edge_connectivity(graph)

    labels = edge_cut_labels(graph)
    return cut_text(len(labels), labels)


def node_connectivity(graph, connected, list_cut):
    """Fewest nodes whose removal disconnects the graph, with one such set when list_cut is on."""
    nodes = graph.number_of_nodes()

    if nodes < 2:
        return "— (one node)"

    if not connected:
        return "0 (already disconnected)"

    pairs = nodes * (nodes - 1) if graph.is_directed() else nodes * (nodes - 1) // 2
    if graph.number_of_edges() == pairs:
        return "None (complete graph)"

    if not list_cut:
        return nx.node_connectivity(graph)

    cut = directed_node_cut(graph) if graph.is_directed() else nx.minimum_node_cut(graph)

    if cut is None:
        return nx.node_connectivity(graph)

    return cut_text(len(cut), [vertex_label(graph, vertex) for vertex in cut])


def directed_node_cut(digraph):
    """Fewest nodes whose removal leaves the rest not strongly connected (NetworkX's own search can
    miss these), or None when the search gives up on a large graph."""
    size = nx.node_connectivity(digraph)

    for cut in islice(combinations(digraph, size), MAX_CUT_TRIES):
        rest = digraph.subgraph(set(digraph) - set(cut))
        if len(rest) > 1 and not nx.is_strongly_connected(rest):
            return cut

    return None


def path_extent(graph, measure, connected):
    """Diameter or radius: infinite when disconnected, undefined with negative distances."""
    if not connected:
        return INFINITY

    if has_negative_weights(graph):
        return "Needs values ≥ 0"

    return measure(graph, weight=WEIGHT)


def face_count(graph, planar):
    """Faces of a planar drawing, counting the outer region once: Euler's formula V − E + F = 1 + C."""
    if not planar:
        return "Not planar"

    components = nx.number_connected_components(graph)
    return graph.number_of_edges() - graph.number_of_nodes() + components + 1


# Facts
# Values several properties share, worked out the first time one of them needs it.

class GraphFacts:
    def __init__(self, graph, options):
        self.graph = graph
        self.edge_cut_listed = options.get("edgeCut", LIST_CUT) == LIST_CUT
        self.node_cut_listed = options.get("nodeCut", LIST_CUT) == LIST_CUT

    @cached_property
    def digraph(self):
        return arcs(self.graph)

    @cached_property
    def connected(self):
        return nx.is_connected(self.graph)

    @cached_property
    def strong(self):
        return nx.is_strongly_connected(self.digraph)

    @cached_property
    def planar(self):
        return nx.is_planar(self.graph)

    @cached_property
    def two_way(self):
        return sum(1 for _, _, directed in self.graph.edges(data="directed") if not directed)


# Property Lists
# Each property is (id, [(row name, value function)]); one property can show several rows.

def total_value_rows(facts):
    return [("Total edge value", facts.graph.size(weight=WEIGHT))] if is_weighted(facts.graph) else []


UNDIRECTED = [
    ("nodes", [("Nodes", lambda f: f.graph.number_of_nodes())]),
    ("edges", [("Edges", lambda f: f.graph.number_of_edges())]),
    ("density", [("Density", lambda f: round(nx.density(f.graph), 2))]),
    ("components", [("Components", lambda f: nx.number_connected_components(f.graph))]),
    ("connected", [("Connected", lambda f: f.connected)]),
    ("edge_connectivity", [("Edge connectivity", lambda f: edge_connectivity(f.graph, f.connected, f.edge_cut_listed))]),
    ("node_connectivity", [("Node connectivity", lambda f: node_connectivity(f.graph, f.connected, f.node_cut_listed))]),
    ("degree_sequence", [("Degree sequence", lambda f: degree_list(f.graph.degree))]),
    ("total_value", total_value_rows),
    ("diameter", [("Diameter", lambda f: path_extent(f.graph, nx.diameter, f.connected))]),
    ("radius", [("Radius", lambda f: path_extent(f.graph, nx.radius, f.connected))]),
    ("girth", [("Girth", lambda f: nx.girth(f.graph))]),
    ("tree", [("Tree", lambda f: nx.is_tree(f.graph))]),
    ("bipartite", [("Bipartite", lambda f: nx.is_bipartite(f.graph))]),
    ("planar", [("Planar", lambda f: f.planar)]),
    ("faces", [("Faces", lambda f: face_count(f.graph, f.planar))]),
    ("average_clustering", [("Average clustering", lambda f: nx.average_clustering(f.graph))]),
    ("transitivity", [("Transitivity", lambda f: nx.transitivity(f.graph))]),
    ("algebraic_connectivity", [("Algebraic connectivity", lambda f: algebraic_connectivity(f.graph))]),
]


# Directed properties use arcs(graph): a two-way edge counts both ways.
DIRECTED = [
    ("nodes", [("Nodes", lambda f: f.graph.number_of_nodes())]),
    ("edges", [("Edges", lambda f: f.graph.number_of_edges())]),
    ("density", [("Density", lambda f: round(nx.density(f.digraph), 2))]),
    ("components", [("Components", lambda f: nx.number_weakly_connected_components(f.digraph))]),
    ("connected", [
        ("Strongly connected", lambda f: f.strong),
        ("Weakly connected", lambda f: nx.is_weakly_connected(f.digraph)),
    ]),
    ("strong_components", [("Strong components", lambda f: nx.number_strongly_connected_components(f.digraph))]),
    ("edge_directions", [
        ("One-way edges", lambda f: f.graph.number_of_edges() - f.two_way),
        ("Two-way edges", lambda f: f.two_way),
    ]),
    ("edge_connectivity", [("Edge connectivity", lambda f: edge_connectivity(f.digraph, f.strong, f.edge_cut_listed))]),
    ("node_connectivity", [("Node connectivity", lambda f: node_connectivity(f.digraph, f.strong, f.node_cut_listed))]),
    ("degree_sequence", [
        ("In-degree sequence", lambda f: degree_list(f.digraph.in_degree)),
        ("Out-degree sequence", lambda f: degree_list(f.digraph.out_degree)),
    ]),
    ("total_value", total_value_rows),
    ("diameter", [("Diameter", lambda f: path_extent(f.digraph, nx.diameter, f.strong))]),
    ("radius", [("Radius", lambda f: path_extent(f.digraph, nx.radius, f.strong))]),
    ("acyclic", [("Acyclic (DAG)", lambda f: nx.is_directed_acyclic_graph(f.digraph))]),
    ("arborescence", [("Rooted tree (arborescence)", lambda f: nx.is_arborescence(f.digraph))]),
    ("reciprocity", [("Reciprocity", lambda f: nx.reciprocity(f.digraph) if f.digraph.number_of_edges() else 0)]),
    ("average_clustering", [("Average clustering", lambda f: nx.average_clustering(f.digraph))]),
    ("girth", [("Girth" + IGNORING, lambda f: nx.girth(f.graph))]),
    ("bipartite", [("Bipartite" + IGNORING, lambda f: nx.is_bipartite(f.graph))]),
    ("planar", [("Planar" + IGNORING, lambda f: f.planar)]),
    ("faces", [("Faces" + IGNORING, lambda f: face_count(f.graph, f.planar))]),
    ("transitivity", [("Transitivity" + IGNORING, lambda f: nx.transitivity(f.graph))]),
    ("algebraic_connectivity", [("Algebraic connectivity" + IGNORING, lambda f: algebraic_connectivity(f.graph))]),
]


# Result

def property_rows(rows, facts):
    """Rows are a list of (name, value function), or one function giving finished (name, value) pairs."""
    if callable(rows):
        return rows(facts)
    return [(name, value(facts)) for name, value in rows]


def graph_properties(graph, options=None):
    """options: {"hidden": [property ids], "edgeCut"/"nodeCut": "list" or "count"}; defaults show everything."""
    options = options or {}
    directed = has_directed_edges(graph)
    hidden = set(options.get("hidden", []))
    facts = GraphFacts(graph, options)
    highlights, rows = [], []

    for property_id, property_rows_spec in DIRECTED if directed else UNDIRECTED:
        if property_id in hidden:
            continue

        shown = [[name, format_value(value)] for name, value in property_rows(property_rows_spec, facts)]
        (highlights if property_id in HIGHLIGHTS else rows).extend(shown)

    if not highlights and not rows:
        return {"error": ALL_HIDDEN}

    result = {"kind": "properties", "title": "Properties", "highlights": highlights, "rows": rows}

    if directed:
        result["note"] = DIRECTED_NOTE

    return with_note(result, graph, PROPERTIES_NOTE)
