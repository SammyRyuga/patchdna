"""Run PatchDNA's synthetic cases against an existing API server."""
from argparse import ArgumentParser
import json

import httpx


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:8000/api")
    parser.add_argument("--compare", action="store_true")
    args = parser.parse_args()

    def post(client, path, value):
        response = client.post(path, json=value)
        response.raise_for_status()
        return response.json()

    def investigation(scenario, manual_repairs=()):
        with httpx.Client(base_url=args.base_url, timeout=180) as client:
            item = post(client, "demo/seed", {"scenario": scenario})
            result = post(client, f"incidents/{item['id']}/analyze", {"memory": scenario != "checkout"})
            diagnosis = result["diagnosis"]
            proposed = diagnosis["proposed_repair"] if diagnosis else None
            supported = {"increase_pool", "restore_cleanup", "bound_concurrency"}
            repairs = manual_repairs or ([proposed] if proposed in supported else [])
            attempts = [post(client, f"runs/{result['id']}/verify", {"repair": repair}) for repair in repairs]
            print(json.dumps({
                "incident_id": item["id"], "scenario": scenario, "warning": result["warning"],
                "diagnosis": diagnosis, "recalled": [e["id"] for e in result["evidence"]],
                "attempts": [{"id": a["id"], "repair": a["experience"]["verification"]["repair"],
                              "passed": a["experience"]["verification"]["passed"],
                              "retention": a["retention"]} for a in attempts],
            }, indent=2))

    investigation("checkout", ["increase_pool", "restore_cleanup"])
    investigation("billing")
    investigation("traffic")
    if args.compare:
        with httpx.Client(base_url=args.base_url, timeout=180) as client:
            print(json.dumps(post(client, "demo/run", {"scenario": "billing"}), indent=2))


if __name__ == "__main__":
    main()
