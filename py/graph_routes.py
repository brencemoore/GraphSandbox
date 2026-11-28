"""The Routes tab: whether the graph has each Euler and Hamilton route, with an example or the reason.

Undirected graphs use py/graph_traversals.py; graphs with directed edges use py/graph_directed_routes.py,
where routes follow each directed edge its own way and two-way edges either way.
"""

from graph_model import has_directed_edges
from graph_traversals import euler_trail, euler_circuit, hamilton_path, hamilton_cycle
from graph_directed_routes import directed_euler_trail, directed_euler_circuit, directed_hamilton_path, directed_hamilton_cycle


NOTE = "Routes ignore edge values. Euler routes ignore nodes with no edges."
DIRECTED_NOTE = "Routes follow edge directions; two-way edges can be used either way."

# (name, definition, undirected check, directed check, walkthrough name in py/graph_steps.py for its Show the steps button)
ROUTES = [
    ("Euler trail", "Uses every edge exactly once.", euler_trail, directed_euler_trail, "euler_trail"),
    ("Euler circuit", "Uses every edge exactly once and ends where it started.", euler_circuit, directed_euler_circuit, "euler_circuit"),
    ("Hamilton path", "Visits every node exactly once.", hamilton_path, directed_hamilton_path, "hamilton_path"),
    ("Hamilton cycle", "Visits every node exactly once and returns to the start.", hamilton_cycle, directed_hamilton_cycle, "hamilton_cycle"),
]


def routes_result(graph, label):
    directed = has_directed_edges(graph)
    rows = [
        {"name": name, "definition": definition, "steps": steps, **(directed_check if directed else check)(graph, label)}
        for name, definition, check, directed_check, steps in ROUTES
    ]
    return {
        "kind": "routes",
        "title": "Euler and Hamilton routes",
        "note": f"{NOTE} {DIRECTED_NOTE}" if directed else NOTE,
        "rows": rows,
    }
