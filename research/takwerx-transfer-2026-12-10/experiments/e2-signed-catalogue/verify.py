"""E2: Does the published infratak-etl-catalog verify as its README describes (Ed25519 over the
exact bytes, monotonic serial), and do tampering and rollback fail closed? Independent
implementation using the Python 'cryptography' package; no infra-TAK code executed.
Usage: python3 -I verify.py <catalog-repo-dir> <infra-TAK-repo-dir>"""
import base64, json, sys, hashlib
from cryptography.hazmat.primitives.serialization import load_pem_public_key
from cryptography.exceptions import InvalidSignature

cat_dir, infra_dir = sys.argv[1], sys.argv[2]
pub = load_pem_public_key(open(f"{infra_dir}/modules/etlrunner/catalog_signing.pub", "rb").read())

def verify(raw: bytes, sig_text: str) -> bool:
    try:
        pub.verify(base64.b64decode(sig_text.strip(), validate=True), raw)
        return True
    except (InvalidSignature, ValueError):
        return False

def accept(raw: bytes, sig_text: str, floor: int):
    if not verify(raw, sig_text):
        return False, "signature does not verify"
    serial = json.loads(raw).get("serial")
    if not isinstance(serial, int) or isinstance(serial, bool) or serial < floor:
        return False, f"serial {serial} below floor {floor} (rollback refused)"
    return True, f"accepted serial {serial}"

results = {}
for name in ["catalog.json", "takportal-verified.json", "takserver-tested.json"]:
    raw = open(f"{cat_dir}/{name}", "rb").read()
    sig = open(f"{cat_dir}/{name}.sig").read()
    results[name] = {"sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw), "verifies": verify(raw, sig)}

raw = open(f"{cat_dir}/catalog.json", "rb").read(); sig = open(f"{cat_dir}/catalog.json.sig").read()
serial = json.loads(raw)["serial"]
flipped = bytearray(raw); flipped[len(flipped) // 2] ^= 0x01
reformatted = json.dumps(json.loads(raw), indent=1).encode()  # same data, different bytes
bundled_raw = open(f"{infra_dir}/modules/etlrunner/catalog.json", "rb").read()
cases = {
    "genuine, floor = own serial": accept(raw, sig, serial),
    "one bit flipped": accept(bytes(flipped), sig, serial),
    "same JSON re-serialised": accept(reformatted, sig, serial),
    "genuine but floor above serial (rollback)": accept(raw, sig, serial + 1),
    "signature for another file": accept(raw, open(f"{cat_dir}/takportal-verified.json.sig").read(), serial),
}
print(json.dumps({"files": results, "serial": serial,
    "entries": len(json.loads(raw).get("entries", json.loads(raw).get("etls", []))) if isinstance(json.loads(raw), dict) else None,
    "bundled_in_infra_tak": {"sha256": hashlib.sha256(bundled_raw).hexdigest(), "serial": json.loads(bundled_raw).get("serial"),
                             "identical_to_repo": bundled_raw == raw},
    "cases": {k: {"accepted": v[0], "reason": v[1]} for k, v in cases.items()}}, indent=2))
