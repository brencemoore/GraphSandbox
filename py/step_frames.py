"""Frames for the step-by-step walkthroughs shown on the canvas (js/graph/step-view.js).

A walkthrough is {"kind": "steps", "title", "endpoints": [node id], "legend": [[role, text]],
"frames": [frame]}. Each frame is one substep: {"step", "title", "text", "nodes": {id: role},
"edges": {id: role}, "values": {node id: badge text}, "edge_labels": {edge id: text},
"arrows": {edge id: "forward" | "backward"}, "status"}. Step 0 is the starting position.

Roles color the canvas: "current" (yellow), "visited" (blue), "path" (green), "rejected" (red),
and for edges "skipped" (dashed). Endpoints (a start, a source and sink) get a double border.
Badges sit above their vertices; edge labels replace an edge's usual label.
"""

import re


MAX_FRAMES = 600


# Names

def natural_key(text):
    """Sorts '2' before '10' and 'v2' before 'v10'."""
    return [int(part) if part.isdigit() else part.lower() for part in re.split(r"(\d+)", str(text))]


def label(graph, vertex):
    return graph.nodes[vertex]["label"]


def in_label_order(graph, vertices):
    return sorted(vertices, key=lambda vertex: natural_key(label(graph, vertex)))


def edge_id(graph, a, b):
    return graph.edges[a, b]["id"]


def edge_text(graph, a, b):
    """The edge's name, or 'a–b' from its ends' labels ('a→b' in a DiGraph, the way it is used)."""
    arrow = "→" if graph.is_directed() else "–"
    return graph.edges[a, b].get("name") or f"{label(graph, a)}{arrow}{label(graph, b)}"


def route_text(graph, route):
    return " → ".join(label(graph, vertex) for vertex in route)


def route_edges(graph, route):
    return [edge_id(graph, a, b) for a, b in zip(route, route[1:])]


# Recording

class Recorder:
    """Collects the frames. After max_frames (None: no limit) only final frames are kept, and the
    first of them says that substeps were left out."""

    def __init__(self, max_frames=MAX_FRAMES):
        self.frames = []
        self.max_frames = max_frames
        self.truncated = False

    def is_full(self):
        return self.max_frames is not None and len(self.frames) >= self.max_frames

    def add(self, step, title, text, nodes=None, edges=None, values=None, edge_labels=None, arrows=None, status="", final=False):
        if self.is_full() and not final:
            self.truncated = True
            return

        if final and self.truncated:
            text = f"(Substeps after the first {self.max_frames} are not shown.) {text}"
            self.truncated = False

        self.frames.append({
            "step": step,
            "title": title,
            "text": text,
            "nodes": dict(nodes or {}),
            "edges": dict(edges or {}),
            "values": dict(values or {}),
            "edge_labels": dict(edge_labels or {}),
            "arrows": dict(arrows or {}),
            "status": status,
        })


def walkthrough(title, recorder, endpoints=(), legend=()):
    return {
        "kind": "steps",
        "title": title,
        "endpoints": list(endpoints),
        "legend": [list(entry) for entry in legend],
        "frames": recorder.frames,
    }
