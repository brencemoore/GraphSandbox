"""Step-by-step walkthroughs for the canvas, called from the browser through Pyodide.

Euler and Hamilton routes are in py/graph_route_steps.py; connected components, the bipartite check
and shortest paths in py/graph_search_steps.py. Each returns a walkthrough (see py/step_frames.py).
The maximum flow walkthrough has its own entry point in py/graph_flow.py.
With directed edges, routes and shortest paths follow them; components and the bipartite check ignore them.
"""

import json

from graph_math import build_graph
from graph_route_steps import euler_trail_steps, euler_circuit_steps, hamilton_path_steps, hamilton_cycle_steps
from graph_search_steps import components_steps, two_coloring_steps, shortest_paths_steps


WALKTHROUGHS = {
    "euler_trail": euler_trail_steps,
    "euler_circuit": euler_circuit_steps,
    "hamilton_path": hamilton_path_steps,
    "hamilton_cycle": hamilton_cycle_steps,
    "components": components_steps,
    "two_coloring": two_coloring_steps,
    "shortest_paths": shortest_paths_steps,
}


def walkthrough_steps(name, graph_json, start):
    """Runs one walkthrough on a graph sent as JSON; start is a node id or "" (shortest paths use it)."""
    if name not in WALKTHROUGHS:
        return json.dumps({"error": "This page is out of date. Reload it to get the latest version."})

    graph = build_graph(json.loads(graph_json))

    if graph.number_of_nodes() == 0:
        return json.dumps({"error": "Add at least one node first."})

    try:
        return json.dumps(WALKTHROUGHS[name](graph, start or None))
    except Exception as error:  # shown as a message instead of crashing
        return json.dumps({"error": str(error)})
