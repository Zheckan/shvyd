#!/usr/bin/env python3
"""Score saved benchmark translations for accuracy and run-to-run consistency.

Reads results.json files written by benchmark-cloud.py or benchmark-opencode-go.py
and an input set whose items carry a reference translation plus targeted checks:
`expect` lists groups of terms (one term from each group must appear) and `avoid`
lists terms that signal a literal or wrong reading. Only warm-phase samples are
scored, so every route is judged on the same repeated rounds. No network access.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import re
from statistics import mean

ROOT = Path(__file__).resolve().parent.parent
APOSTROPHES = re.compile("[\u2019\u02bc\u2018`\u2032]")
CYRILLIC = re.compile("[\u0400-\u04ff]")
NAMES = {
    "azure-auto": "Azure",
    "deepl-latency_optimized-auto": "DeepL speed",
    "deepl-quality_optimized-auto": "DeepL quality",
    "groq-qwen-complete": "Groq Qwen3.8 27B",
    "cohere-north-complete": "Cohere North Small Translate",
    "cohere-r7b-complete": "Cohere Command R7B",
    "cloudflare-m2m100-en": "Cloudflare M2M100",
    "gemini-flash-lite-complete": "Gemini 3.1 Flash-Lite",
    "gemini-3.5-flash-lite-complete": "Gemini 3.5 Flash-Lite",
    "go-deepseek-v4.1-flash-fast": "Go DeepSeek V4.1 Flash Fast",
    "go-deepseek-v4.1-flash": "Go DeepSeek V4.1 Flash",
    "go-qwen3.8-flash": "Go Qwen3.8 Flash",
    "go-glm-5.3-flash": "Go GLM-5.3 Flash",
    "go-mimo-v2.6-flash": "Go MiMo-V2.6 Flash",
}


def normalize(text):
    """Text as a reader sees it: one apostrophe, single spaces, no edge space."""
    return " ".join(APOSTROPHES.sub("'", text.replace("\u00a0", " ")).split())


def chrf(hypothesis, reference, order=6, beta=2):
    """Character n-gram F-score (chrF), 0-100, ignoring whitespace."""
    hypothesis = "".join(hypothesis.split())
    reference = "".join(reference.split())
    precisions, recalls = [], []
    for n in range(1, order + 1):
        hyp = Counter(hypothesis[i:i + n] for i in range(len(hypothesis) - n + 1))
        ref = Counter(reference[i:i + n] for i in range(len(reference) - n + 1))
        if not hyp or not ref:
            continue
        matches = sum((hyp & ref).values())
        precisions.append(matches / sum(hyp.values()))
        recalls.append(matches / sum(ref.values()))
    if not precisions:
        return 100.0 if hypothesis == reference else 0.0
    precision, recall = mean(precisions), mean(recalls)
    if precision + recall == 0:
        return 0.0
    return round((1 + beta ** 2) * precision * recall / (beta ** 2 * precision + recall) * 100, 3)


def check_output(item, output):
    """Targeted accuracy checks for one translation of one input item."""
    text = normalize(output).lower()
    reference = normalize(item["reference"])
    problems = []
    cyrillic = len(CYRILLIC.findall(text))
    if text == normalize(item["text"]).lower() or cyrillic < len(CYRILLIC.findall(reference)) / 2:
        problems.append("untranslated")
    for group in item.get("expect", []):
        if not any(normalize(term).lower() in text for term in group):
            problems.append("missing: " + " / ".join(group))
    for term in item.get("avoid", []):
        if normalize(term).lower() in text:
            problems.append("avoided: " + term)
    # A single reference is one of many valid wordings, so judge length against
    # both it and the source: half the shorter is an omission, 1.8 times the
    # longer is added commentary. Small absolute differences never count.
    length = len(normalize(output))
    shorter, longer = sorted((len(reference), len(normalize(item["text"]))))
    if length < shorter * 0.5 and shorter - length > 15:
        problems.append("too short")
    elif length > longer * 1.8 and length - longer > 15:
        problems.append("too long")
    return {"pass": not problems, "problems": problems,
            "length_ratio": round(length / len(reference), 3) if reference else None}


def score_item(item, attempts):
    outputs = [sample["translation"] for sample in attempts if sample.get("ok")]
    checks = [check_output(item, output) for output in outputs]
    counts = Counter(normalize(output) for output in outputs)
    compared = len(outputs) >= 2
    pairs = [chrf(a, b) for i, a in enumerate(outputs) for j, b in enumerate(outputs) if i != j]
    return {
        "attempted": len(attempts),
        "successful": len(outputs),
        "distinct_outputs": len(counts) if compared else None,
        "modal_share": max(counts.values()) / len(outputs) if compared else None,
        "run_chrf_mean": round(mean(pairs), 3) if compared else None,
        "run_chrf_min": min(pairs) if compared else None,
        "check_passes": sum(check["pass"] for check in checks),
        "problems": dict(Counter(problem for check in checks for problem in check["problems"])),
        "reference_chrf_mean": round(mean(chrf(output, item["reference"]) for output in outputs), 3) if outputs else None,
        "outputs": [{"text": text, "runs": runs} for text, runs in counts.most_common()],
    }


def summarize(samples, items):
    """Per-route accuracy and consistency over warm-phase samples."""
    routes = {}
    variants = sorted({sample["variant"] for sample in samples if sample.get("phase") == "warm"})
    for variant in variants:
        warm = [sample for sample in samples if sample["variant"] == variant and sample.get("phase") == "warm"
                and sample.get("input_id") in items]
        scored = {}
        for item_id in items:
            attempts = [sample for sample in warm if sample["input_id"] == item_id]
            if attempts:
                scored[item_id] = score_item(items[item_id], attempts)
        compared = [entry for entry in scored.values() if entry["distinct_outputs"] is not None]
        successful = sum(entry["successful"] for entry in scored.values())
        reference_scores = [chrf(sample["translation"], items[sample["input_id"]]["reference"])
                            for sample in warm if sample.get("ok")]
        routes[variant] = {
            "label": NAMES.get(variant, variant),
            "attempted": len(warm),
            "successful": successful,
            "failed": len(warm) - successful,
            "compared_items": len(compared),
            "identical_items": sum(entry["distinct_outputs"] == 1 for entry in compared),
            "distinct_outputs_mean": round(mean(entry["distinct_outputs"] for entry in compared), 3) if compared else None,
            "modal_share_mean": round(mean(entry["modal_share"] for entry in compared), 3) if compared else None,
            "run_chrf_mean": round(mean(entry["run_chrf_mean"] for entry in compared), 3) if compared else None,
            "run_chrf_min": min(entry["run_chrf_min"] for entry in compared) if compared else None,
            "check_passes": sum(entry["check_passes"] for entry in scored.values()),
            "check_pass_rate": (sum(entry["check_passes"] for entry in scored.values()) / successful) if successful else None,
            "items_always_passing": sum(entry["successful"] > 0 and entry["check_passes"] == entry["successful"]
                                        for entry in scored.values()),
            "reference_chrf_mean": round(mean(reference_scores), 3) if reference_scores else None,
            "items": scored,
        }
    return {"routes": routes}


def percent(value):
    return "n/a" if value is None else f"{value * 100:.0f}%"


def markdown(summary, items):
    routes = sorted(summary["routes"].items(),
                    key=lambda pair: (-(pair[1]["check_pass_rate"] or 0), -(pair[1]["reference_chrf_mean"] or 0)))
    lines = ["| Route | Successful runs | Same output every run | Distinct outputs per text | Run-to-run chrF, mean / lowest | Checks passed | chrF vs reference |",
             "|---|---:|---:|---:|---:|---:|---:|"]
    for variant, route in routes:
        same = f"{route['identical_items']} / {route['compared_items']}"
        runs = "n/a" if route["run_chrf_mean"] is None else f"{route['run_chrf_mean']:.1f} / {route['run_chrf_min']:.1f}"
        distinct = "n/a" if route["distinct_outputs_mean"] is None else f"{route['distinct_outputs_mean']:.2f}"
        reference = "n/a" if route["reference_chrf_mean"] is None else f"{route['reference_chrf_mean']:.1f}"
        lines.append(f"| {route['label']} | {route['successful']} / {route['attempted']} | {same} | {distinct} | {runs} | "
                     f"{percent(route['check_pass_rate'])} | {reference} |")
    lines += ["", "| Text | " + " | ".join(route["label"] for _, route in routes) + " |",
              "|---|" + "---:|" * len(routes)]
    for item_id in items:
        cells = []
        for _, route in routes:
            entry = route["items"].get(item_id)
            if not entry:
                cells.append("–")
                continue
            cell = f"{entry['check_passes']}/{entry['successful']}"
            if entry["distinct_outputs"] and entry["distinct_outputs"] > 1:
                cell += f", {entry['distinct_outputs']} versions"
            cells.append(cell)
        lines.append(f"| {item_id} | " + " | ".join(cells) + " |")
    return "\n".join(lines) + "\n"


def source_info(samples, items):
    """Whether every scored sample translated exactly the text the checks describe.

    Checks and references may be revised after a run; the source texts may not.
    """
    scored = [sample for sample in samples if sample.get("input_id") in items]
    return {"scored_samples": len(scored),
            "texts_match": all(sample.get("text") == items[sample["input_id"]]["text"] for sample in scored)}


def load(paths, items):
    samples, sources = [], []
    for path in paths:
        data = json.loads(path.read_text())
        samples += data.get("samples", [])
        sources.append({"path": str(path), "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                        "input_sha256": data.get("metadata", {}).get("input_sha256"),
                        **source_info(data.get("samples", []), items)})
    return samples, sources


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("results", type=Path, nargs="+")
    parser.add_argument("--inputs", type=Path, default=ROOT / "docs/benchmarks/inputs-quality-en-uk.json")
    parser.add_argument("--output", type=Path, help="Summary JSON path")
    parser.add_argument("--markdown", type=Path, help="Markdown tables path")
    args = parser.parse_args()
    items = {item["id"]: item for item in json.loads(args.inputs.read_text())}
    samples, sources = load(args.results, items)
    summary = summarize(samples, items)
    input_hash = hashlib.sha256(args.inputs.read_bytes()).hexdigest()
    base = args.output.parent if args.output else Path.cwd()
    for source in sources:
        source["path"] = os.path.relpath(source["path"], base)
    summary = {"input_file": os.path.relpath(args.inputs, base), "input_sha256": input_hash,
               "scored_phase": "warm", "sources": sources, **summary}
    text = json.dumps(summary, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        args.output.write_text(text)
    else:
        print(text)
    if args.markdown:
        args.markdown.write_text(markdown(summary, items))
    if not all(source["texts_match"] for source in sources):
        print("Warning: some results translated a different source text than the input file", flush=True)


if __name__ == "__main__":
    main()
