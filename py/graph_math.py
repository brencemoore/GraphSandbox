"""Graph analysis functions called from the browser through Pyodide.

The browser's graph is built by py/graph_model.py. When it has directed edges, the analyses in
DIRECTED_ANALYSES follow them (a directed edge is one way, any other edge two-way, see arcs) and say
how; the rest (the incidence matrix, the Fiedler vector) ignore directions and say so. The Metrics
tab's properties are in py/graph_properties.py, the Routes tab's in py/graph_routes.py.
Every analysis takes the NetworkX graph and returns one of these result kinds:

- table:      {"kind", "title", "columns": [str], "rows": [[label, value, ...]]}
- tables:     {"kind", "title", "tables": [table, ...]}
- scores:     {"kind", "title", "rows": [[node label, score]]}
- properties: {"kind", "title", "highlights": [[name, value]], "rows": [[name, value]]}
- routes:     {"kind", "title", "rows": [{"name", "definition", "steps", "verdict", "route", "reason"}]}
- fiedler:    {"kind", "eigenvalue", "notes": [str], "values": [[node id, label, value]]} for the canvas

Any result may also carry a "note" shown under its title.

Edge values are stored as the "weight" attribute; a blank value is weight 1.
Matrices, spectra, eigenvector centrality and PageRank treat weights as connection
strengths. Shortest-path measures (distances, betweenness, closeness, harmonic,
diameter, radius) treat them as lengths.
"""

import json
from functools import partial

import networkx as nx
import numpy as np

from graph_model import (
    WEIGHT, build_graph, arcs, drawn_way, following_directions, has_directed_edges, has_negative_weights,
    is_weighted, vertices, vertex_label, vertex_labels, edge_label,
)
from graph_results import (
    INFINITY, add_note, format_value, table_result, matrix_result, scores_result,
    with_note, with_direction_note, require_nonnegative_weights,
)
from graph_properties import graph_properties
from graph_routes import routes_result


STRENGTH_NOTE = "Edge values are used as connection strengths (blank = 1)."
DISTANCE_NOTE = "Edge values are used as distances (blank = 1)."
UNWEIGHTED_NOTE = "Counts edges; edge values are not used."
DIRECTIONS_NOTE = "Edge directions are ignored here."
ROW_TO_COLUMN_NOTE = "Rows are where edges start and columns where they end; two-way edges count both ways."
OUT_DEGREE_NOTE = "Uses out-degrees: the edges leaving each node, with two-way edges leaving both ends."
LAPLACIAN_NOTE = "D − A with out-degrees, rows to columns; two-way edges count both ways."
NORMALIZED_LAPLACIAN_NOTE = "I − D⁻¹A with out-degrees (the random-walk Laplacian); two-way edges count both ways."
DIRECTED_DISTANCE_NOTE = "Distances from each row to each column, following edge directions; two-way edges go both ways."
ORIENTATION_NOTE = "Each edge is −1 where it starts and +1 where it ends; two-way edges use the way they were drawn."
FIEDLER_DIRECTIONS_NOTE = "Directions ignored"
DIRECTED_SPECTRUM_NOTE = ("With directed edges the matrix is not symmetric, so eigenvalues can be complex (a + bi) and "
                          "eigenvectors need not be at right angles. Each eigenvector is scaled so its largest entry is real and positive.")

# Centrality with directed edges (two-way edges count both ways).
DIRECTED_CENTRALITY_NOTES = {
    "degree": "In-degree plus out-degree, over n − 1; two-way edges count both ways.",
    "betweenness": "Shortest paths follow edge directions.",
    "closeness": "Uses the distances to each node from the others, following edge directions.",
    "harmonic": "Uses the distances to each node from the others, following edge directions.",
    "eigenvector": "A node scores highly when edges point to it from high-scoring nodes.",
    "pagerank": "A random walk follows edge directions.",
}


def orient_eigenvectors(eigenvectors):
    """Eigenvectors are only defined up to sign, so flip each to make its largest entry positive."""
    for column in eigenvectors.T:
        if column[np.argmax(np.abs(column))] < 0:
            column *= -1
    return eigenvectors


def eigen_decomposition(matrix, descending):
    """Eigenvalues of a symmetric matrix in order, with unit eigenvectors as matching columns."""
    eigenvalues, eigenvectors = np.linalg.eigh(matrix)
    order = np.argsort(eigenvalues)

    if descending:
        order = order[::-1]

    return eigenvalues[order], orient_eigenvectors(eigenvectors[:, order])


def scale_to_real_largest(vector):
    """Unit length, with the largest entry (the first, if several tie) real and positive."""
    largest = vector[np.argmax(np.abs(vector) > np.abs(vector).max() - 1e-9)]
    vector = vector * (abs(largest) / largest)
    return vector / np.linalg.norm(vector)


def general_eigen_decomposition(matrix, descending):
    """Eigenvalues of any square matrix, ordered by real part then imaginary part, with eigenvectors as matching columns."""
    eigenvalues, eigenvectors = np.linalg.eig(matrix.astype(complex))
    eigenvalues = np.where(np.abs(eigenvalues.imag) < 1e-9, eigenvalues.real, eigenvalues)
    order = sorted(range(len(eigenvalues)), key=lambda at: (round(eigenvalues[at].real, 9), round(eigenvalues[at].imag, 9)), reverse=descending)
    vectors = np.column_stack([scale_to_real_largest(eigenvectors[:, at]) for at in order]) if order else eigenvectors
    return eigenvalues[order], vectors


def spectral_result(title, graph, matrix, descending, decomposition=eigen_decomposition):
    eigenvalues, eigenvectors = decomposition(matrix, descending)
    names = [f"λ{index}" for index in range(1, len(eigenvalues) + 1)]

    eigenvalue_rows = [[name, format_value(value)] for name, value in zip(names, eigenvalues)]

    result = {
        "kind": "tables",
        "title": title,
        "note": "Column λk is the unit-length eigenvector for eigenvalue λk.",
        "tables": [
            table_result("Eigenvalues", ["", "Eigenvalue"], eigenvalue_rows),
            matrix_result("Eigenvectors", eigenvectors, vertex_labels(graph), names),
        ],
    }
    return with_note(result, graph, STRENGTH_NOTE)


# Matrices

def adjacency(graph):
    return nx.to_numpy_array(graph, nodelist=vertices(graph), weight=WEIGHT)


def laplacian(graph):
    return nx.laplacian_matrix(graph, nodelist=vertices(graph), weight=WEIGHT).toarray()


def normalized_laplacian(graph):
    return nx.normalized_laplacian_matrix(graph, nodelist=vertices(graph), weight=WEIGHT).toarray()


def incidence(graph, oriented):
    edges = [drawn_way(graph, edge) for edge in graph.edges]
    matrix = nx.incidence_matrix(
        graph, nodelist=vertices(graph), edgelist=edges, oriented=oriented, weight=WEIGHT,
    ).toarray()
    return matrix, [edge_label(graph, edge) for edge in edges]


def directed_adjacency(graph):
    return nx.to_numpy_array(arcs(graph), nodelist=vertices(graph), weight=WEIGHT)


def out_degree_matrix(graph):
    return np.diag(directed_adjacency(graph).sum(axis=1))


def directed_laplacian(graph):
    adjacency_matrix = directed_adjacency(graph)
    return np.diag(adjacency_matrix.sum(axis=1)) - adjacency_matrix


def random_walk_laplacian(graph):
    """I − D⁻¹A; a node with no edges leaving it gets a row of zeros, like an isolated node."""
    adjacency_matrix = directed_adjacency(graph)
    degrees = adjacency_matrix.sum(axis=1)
    inverse = np.divide(1.0, degrees, out=np.zeros_like(degrees), where=degrees != 0)
    return np.diag((degrees != 0).astype(float)) - inverse[:, None] * adjacency_matrix


def square_matrix_result(title, graph, matrix, note):
    labels = vertex_labels(graph)
    return with_note(matrix_result(title, matrix, labels, labels), graph, note)


def undirected_degree_matrix(graph):
    return np.diag([degree for _, degree in graph.degree(vertices(graph), weight=WEIGHT)])


# With directed edges, these matrices use their directed form and say how.
def directed_or_undirected(graph, title, directed_matrix, undirected_matrix, direction_note):
    if not has_directed_edges(graph):
        return square_matrix_result(title, graph, undirected_matrix(graph), STRENGTH_NOTE)

    result = square_matrix_result(title, graph, directed_matrix(graph), STRENGTH_NOTE)
    return with_direction_note(result, graph, direction_note)


def adjacency_matrix(graph):
    return directed_or_undirected(graph, "Adjacency Matrix", directed_adjacency, adjacency, ROW_TO_COLUMN_NOTE)


def degree_matrix(graph):
    return directed_or_undirected(graph, "Degree Matrix", out_degree_matrix, undirected_degree_matrix, OUT_DEGREE_NOTE)


def laplacian_matrix(graph):
    return directed_or_undirected(graph, "Laplacian Matrix", directed_laplacian, laplacian, LAPLACIAN_NOTE)


def normalized_laplacian_matrix(graph):
    return directed_or_undirected(
        graph, "Normalized Laplacian Matrix", random_walk_laplacian, normalized_laplacian, NORMALIZED_LAPLACIAN_NOTE,
    )


def distance_matrix(graph):
    require_nonnegative_weights(graph)
    paths = arcs(graph) if has_directed_edges(graph) else graph
    matrix = nx.floyd_warshall_numpy(paths, nodelist=vertices(graph), weight=WEIGHT)
    result = square_matrix_result("Distance Matrix", graph, matrix, DISTANCE_NOTE)
    return with_direction_note(result, graph, DIRECTED_DISTANCE_NOTE)


def incidence_matrix(graph):
    matrix, edge_labels = incidence(graph, oriented=False)
    result = matrix_result("Incidence Matrix", matrix, vertex_labels(graph), edge_labels)
    return with_note(result, graph, STRENGTH_NOTE)


def oriented_incidence_matrix(graph):
    matrix, edge_labels = incidence(graph, oriented=True)
    result = matrix_result("Oriented Incidence Matrix", matrix, vertex_labels(graph), edge_labels)
    return with_direction_note(with_note(result, graph, STRENGTH_NOTE), graph, ORIENTATION_NOTE)


# Spectra

# With directed edges, the spectra are of the directed matrices (see the Matrices section).
def spectrum(title, graph, directed_matrix, undirected_matrix, descending):
    if not has_directed_edges(graph):
        return spectral_result(title, graph, undirected_matrix(graph), descending)

    result = spectral_result(title, graph, directed_matrix(graph), descending, general_eigen_decomposition)
    return add_note(result, DIRECTED_SPECTRUM_NOTE)


def adjacency_spectrum(graph):
    return spectrum("Adjacency Spectrum", graph, directed_adjacency, adjacency, descending=True)


def laplacian_spectrum(graph):
    return spectrum("Laplacian Spectrum", graph, directed_laplacian, laplacian, descending=False)


def normalized_laplacian_spectrum(graph):
    return spectrum("Normalized Laplacian Spectrum", graph, random_walk_laplacian, normalized_laplacian, descending=False)


# Centrality

# With directed edges, each runs on arcs(graph) and says how directions were used.
def centrality_result(title, graph, scores, kind, note):
    result = with_note(scores_result(title, graph, scores), graph, note)
    return with_direction_note(result, graph, DIRECTED_CENTRALITY_NOTES[kind])


def degree_centrality(graph):
    scores = nx.degree_centrality(following_directions(graph))
    return centrality_result("Degree Centrality", graph, scores, "degree", UNWEIGHTED_NOTE)


def betweenness_centrality(graph):
    require_nonnegative_weights(graph)
    scores = nx.betweenness_centrality(following_directions(graph), weight=WEIGHT)
    return centrality_result("Betweenness Centrality", graph, scores, "betweenness", DISTANCE_NOTE)


def closeness_centrality(graph):
    require_nonnegative_weights(graph)
    scores = nx.closeness_centrality(following_directions(graph), distance=WEIGHT)
    return centrality_result("Closeness Centrality", graph, scores, "closeness", DISTANCE_NOTE)


def harmonic_centrality(graph):
    require_nonnegative_weights(graph)
    scores = nx.harmonic_centrality(following_directions(graph), distance=WEIGHT)
    return centrality_result("Harmonic Centrality", graph, scores, "harmonic", DISTANCE_NOTE)


def eigenvector_centrality(graph):
    try:
        scores = nx.eigenvector_centrality(following_directions(graph), max_iter=1000, weight=WEIGHT)
    except nx.PowerIterationFailedConvergence:
        raise ValueError("Eigenvector centrality didn't settle for this graph. With directed edges it needs "
                         "every node to be reachable along the directions from a cycle (try PageRank instead).")
    return centrality_result("Eigenvector Centrality", graph, scores, "eigenvector", STRENGTH_NOTE)


def pagerank(graph):
    scores = nx.pagerank(following_directions(graph), weight=WEIGHT)
    return centrality_result("PageRank", graph, scores, "pagerank", STRENGTH_NOTE)


# Fiedler Vector

REPEATED_EIGENVALUE_GAP = 1e-8
SIGN_TIE_TOLERANCE = 1e-9


def fiedler_notes(graph, eigenvalues):
    """Short notes for the canvas panel when the vector isn't the usual unique split."""
    notes = []

    if not nx.is_connected(graph):
        notes.append("Disconnected: λ₂ = 0")
    elif len(eigenvalues) > 2 and eigenvalues[2] - eigenvalues[1] < REPEATED_EIGENVALUE_GAP:
        notes.append("λ₂ repeats: not unique")

    if is_weighted(graph):
        notes.append("Weighted by edge values")

    return notes


def orient_by_first_largest(vector):
    """Flips the vector so its first largest-magnitude entry is positive. Symmetric graphs often
    have ties, and picking the first keeps the colors from flipping with rounding noise."""
    magnitudes = np.abs(vector)
    first_largest = np.argmax(magnitudes >= magnitudes.max() - SIGN_TIE_TOLERANCE)
    return -vector if vector[first_largest] < 0 else vector


def fiedler_vector(graph):
    """Unit eigenvector of the Laplacian's second-smallest eigenvalue λ₂ (algebraic connectivity).
    Its signs split the graph in two."""
    if graph.number_of_nodes() < 2:
        raise ValueError("The Fiedler vector needs at least 2 nodes.")

    eigenvalues, eigenvectors = eigen_decomposition(laplacian(graph), descending=False)
    values = orient_by_first_largest(eigenvectors[:, 1])

    return {
        "kind": "fiedler",
        "eigenvalue": format_value(eigenvalues[1]),
        "values": [
            [vertex, vertex_label(graph, vertex), format_value(value)]
            for vertex, value in zip(vertices(graph), values)
        ],
        "notes": fiedler_notes(graph, eigenvalues),
    }


def graph_routes(graph):
    return routes_result(graph, partial(vertex_label, graph))


# Entry Point

ANALYSES = {
    "graph_properties": graph_properties,
    "graph_routes": graph_routes,
    "fiedler_vector": fiedler_vector,
    "degree_centrality": degree_centrality,
    "betweenness_centrality": betweenness_centrality,
    "closeness_centrality": closeness_centrality,
    "harmonic_centrality": harmonic_centrality,
    "eigenvector_centrality": eigenvector_centrality,
    "pagerank": pagerank,
    "adjacency_matrix": adjacency_matrix,
    "degree_matrix": degree_matrix,
    "laplacian_matrix": laplacian_matrix,
    "normalized_laplacian_matrix": normalized_laplacian_matrix,
    "incidence_matrix": incidence_matrix,
    "oriented_incidence_matrix": oriented_incidence_matrix,
    "distance_matrix": distance_matrix,
    "adjacency_spectrum": adjacency_spectrum,
    "laplacian_spectrum": laplacian_spectrum,
    "normalized_laplacian_spectrum": normalized_laplacian_spectrum,
}


# These follow edge directions themselves, so they don't get the note that directions are ignored.
DIRECTED_ANALYSES = {
    "graph_properties", "graph_routes",
    "degree_centrality", "betweenness_centrality", "closeness_centrality", "harmonic_centrality",
    "eigenvector_centrality", "pagerank",
    "adjacency_matrix", "degree_matrix", "laplacian_matrix", "normalized_laplacian_matrix",
    "oriented_incidence_matrix", "distance_matrix",
    "adjacency_spectrum", "laplacian_spectrum", "normalized_laplacian_spectrum",
}


def with_directions_note(result, graph):
    """Says that directions were ignored when the graph has directed edges."""
    if not graph.graph["directed_edges"]:
        return result

    if result["kind"] == "fiedler":
        result["notes"].append(FIEDLER_DIRECTIONS_NOTE)
    else:
        result["note"] = f"{result['note']} {DIRECTIONS_NOTE}" if "note" in result else DIRECTIONS_NOTE

    return result


# Analyses that take options from Settings (sent as JSON), such as which Metrics properties to calculate.
ANALYSES_WITH_OPTIONS = {"graph_properties"}


def run_analysis(name, graph_json, options_json="{}"):
    """Runs one analysis on a graph sent as JSON and returns the result as JSON."""
    graph = build_graph(json.loads(graph_json))

    # The page asked for an analysis this file doesn't have, so one of them is an older copy.
    if name not in ANALYSES:
        return json.dumps({"error": "This page is out of date. Reload it to get the latest version."})

    if graph.number_of_nodes() == 0:
        return json.dumps({"error": "Add at least one node to analyze the graph."})

    try:
        result = ANALYSES[name](graph, json.loads(options_json)) if name in ANALYSES_WITH_OPTIONS else ANALYSES[name](graph)
        return json.dumps(result if name in DIRECTED_ANALYSES else with_directions_note(result, graph))
    except Exception as error:  # NetworkX errors are shown in the panel instead of crashing
        return json.dumps({"error": str(error)})
