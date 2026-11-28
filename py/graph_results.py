"""Result shapes and number formatting shared by the analysis modules (see py/graph_math.py for the kinds)."""

import numpy as np

from graph_model import has_directed_edges, has_negative_weights, is_weighted, vertex_label


DECIMALS = 4
INFINITY = "∞"
COMPLEX_TOLERANCE = 1e-9


# Formatting

def format_value(value):
    if isinstance(value, (bool, np.bool_)):
        return "Yes" if value else "No"

    if isinstance(value, str):
        return value

    if isinstance(value, (complex, np.complexfloating)):
        return format_complex(value)

    if np.isinf(value):
        return INFINITY

    rounded = round(float(value), DECIMALS) + 0.0  # + 0.0 turns -0.0 into 0.0
    return int(rounded) if rounded.is_integer() else rounded


def format_complex(value):
    """A real number when the imaginary part is negligible, otherwise 'a + bi'."""
    real, imaginary = format_value(float(value.real)), format_value(abs(float(value.imag)))

    if abs(value.imag) < COMPLEX_TOLERANCE or imaginary == 0:
        return real

    sign = "−" if value.imag < 0 else "+"
    return f"{real} {sign} {imaginary}i"


# Results

def table_result(title, columns, rows):
    return {"kind": "table", "title": title, "columns": columns, "rows": rows}


def matrix_result(title, matrix, row_labels, column_labels):
    rows = [
        [label] + [format_value(value) for value in row]
        for label, row in zip(row_labels, matrix)
    ]
    return table_result(title, [""] + column_labels, rows)


def scores_result(title, graph, scores):
    rows = [[vertex_label(graph, vertex), format_value(scores[vertex])] for vertex in graph.nodes]
    return {"kind": "scores", "title": title, "rows": rows}


# Notes

def add_note(result, note):
    result["note"] = f"{result['note']} {note}" if "note" in result else note
    return result


def with_note(result, graph, note):
    """Adds a note about edge values to a result when the graph has any."""
    return add_note(result, note) if is_weighted(graph) else result


def with_direction_note(result, graph, note):
    """Adds a note about edge directions to a result when the graph has directed edges."""
    return add_note(result, note) if has_directed_edges(graph) else result


def require_nonnegative_weights(graph):
    if has_negative_weights(graph):
        raise ValueError("Distance-based results need edge values of 0 or more.")
