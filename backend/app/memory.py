import logging
from collections import defaultdict
from contextlib import contextmanager
from datetime import datetime

from hindsight_client import Hindsight

log = logging.getLogger(__name__)


class ProviderError(Exception):
    pass


class HindsightMemory:
    def __init__(self, settings, factory=Hindsight):
        self.settings = settings
        self.factory = factory

    def bank(self, scope):
        return f"{self.settings.hindsight_bank_id}-{scope}"

    @contextmanager
    def client(self, operation):
        key = self.settings.hindsight_api_key.get_secret_value()
        if not key:
            raise ProviderError("Set HINDSIGHT_API_KEY in the root .env to use Hindsight.")
        try:
            client = self.factory(
                base_url=self.settings.hindsight_base_url, api_key=key,
                timeout=22, max_attempts=2, user_agent="patchdna/1.0",
            )
            try:
                yield client
            finally:
                client.close()
        except ProviderError:
            raise
        except Exception as exc:
            log.warning("Hindsight %s failed (%s)", operation, type(exc).__name__)
            raise ProviderError(f"Hindsight {operation} failed. Check the bank access, key, and network, then retry.") from None

    def retain(self, scope, experience, scenario):
        bank = self.bank(scope)
        result = experience.verification
        outcome = "passed" if result.passed else "failed"
        metadata = {
            "schema": "patchdna-v1", "incident_id": experience.incident_id,
            "fingerprint": experience.fingerprint, "outcome": outcome,
            "service": experience.service, "environment": experience.environment,
            "repair": result.repair.value, "test": result.test,
            "recorded_at": experience.recorded_at, "evidence": result.evidence[-1],
        }
        # Plain text helps the fact extractor. The JSON is the source record.
        original = (
            f"In a synthetic {experience.service} incident with {experience.error_type}, "
            f"verification of {result.repair.value} {outcome}. "
            f"Observed mechanism: {experience.fingerprint}. {result.evidence[-1]}\n"
            + experience.model_dump_json()
        )
        with self.client("retain") as client:
            client.create_bank(bank_id=bank)
            accepted = client.retain(
                bank_id=bank, document_id=experience.id, content=original,
                context="PatchDNA synthetic incident repair verification",
                timestamp=datetime.fromisoformat(experience.recorded_at),
                metadata=metadata, tags=["patchdna-verified", scenario], retain_async=False,
            )
            if not accepted.success or accepted.var_async or accepted.items_count != 1:
                raise ProviderError("Hindsight did not confirm synchronous retention. Retry this outcome.")
        log.info("Hindsight retain bank=%s document=%s outcome=%s", bank, experience.id, outcome)

    def recall(self, scope, query, checkout_only=False):
        bank = self.bank(scope)
        tags = ["patchdna-verified", "checkout"] if checkout_only else ["patchdna-verified"]
        with self.client("recall") as client:
            client.create_bank(bank_id=bank)
            listing = client.list_documents(bank, limit=1, tags=tags, tags_match="all_strict")
            if listing.total == 0:
                return []
            result = client.recall(
                bank_id=bank, query=query, types=["world", "experience"],
                max_tokens=2400, budget="mid", tags=tags, tags_match="all_strict",
            )
            grouped = defaultdict(list)
            for hit in result.results:
                if hit.document_id:
                    grouped[hit.document_id].append(hit)
            records = []
            for document_id, hits in list(grouped.items())[:8]:
                metadata = next((hit.metadata for hit in hits if hit.metadata), None)
                if not metadata:
                    rows = client.list_documents(bank, q=document_id, limit=10,
                                                 tags=tags, tags_match="all_strict")
                    metadata = next((row.document_metadata for row in rows.items
                                     if row.id == document_id), None)
                if not metadata or metadata.get("schema") != "patchdna-v1":
                    continue
                records.append({"id": document_id, "metadata": metadata,
                                "facts": [{"id": hit.id, "text": hit.text} for hit in hits[:3]]})
        log.info("Hindsight recall bank=%s documents=%d", bank, len(records))
        return records

    def browse(self, scope, offset=0):
        bank = self.bank(scope)
        with self.client("list") as client:
            client.create_bank(bank_id=bank)
            documents = client.list_documents(bank, tags=["patchdna-verified"], tags_match="all_strict",
                                              limit=20, offset=offset)
        return {
            "bank": bank, "total": documents.total,
            "items": [{"id": item.id, "metadata": item.document_metadata or {},
                       "facts": [], "created_at": item.created_at}
                      for item in documents.items],
        }

    def reflect(self, scope, query):
        bank = self.bank(scope)
        with self.client("reflect") as client:
            client.create_bank(bank_id=bank)
            result = client.reflect(bank, query, tags=["patchdna-verified"],
                                    tags_match="all_strict", include_facts=True)
        facts = result.based_on.memories if result.based_on else []
        return {"text": result.text, "sources": [
            {"id": fact.id, "document_id": fact.document_id, "text": fact.text} for fact in facts or []
        ]}
